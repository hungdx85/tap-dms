import type { Tables } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/client";

export type Dealer = Tables<"dealers">;
export type Group = Tables<"dealer_groups">;
export type Draft = Omit<Dealer, "id" | "created_at" | "updated_at">;
export type DirectoryData = {
  dealers: Dealer[];
  groups: Group[];
  reps: Pick<Tables<"profiles">, "id" | "full_name" | "is_active">[];
};
export type Save = (task: () => Promise<string>) => Promise<void>;
export const types = [
  ["company","Doanh nghiệp"], ["household_business","Hộ kinh doanh"], ["individual","Cá nhân"]
];
export const typeLabel = (kind:string) => types.find(([key])=>key===kind)?.[1];
export const status = (active:boolean) => active ? "Hoạt động" : "Ngừng hoạt động";
export const empty = {q:"",kind:"",group:"",province:"",rep:"",active:""};
export const normalize = (text:string) => text.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu,"").replaceAll("đ","d");

export const isDemo = (d:Dealer) => /^DEMO-DL-\d{2}$/.test(d.code) && d.notes?.startsWith("Dữ liệu minh họa TAP");
const digits = (value:string|null) => value?.replace(/\D/g,"")??"";

export function filter(data:DirectoryData, f:typeof empty){
  const query=normalize(f.q);
  const number=/^[\d\s().+-]+$/.test(query)?digits(query):"";
  return data.dealers.filter(d =>
    (!f.kind || f.kind===d.dealer_type) &&
    (!f.group || f.group===(d.dealer_group_id??"none")) &&
    (!f.rep || f.rep===d.sales_rep_id) &&
    (!f.province || f.province===d.province) &&
    (!f.active || f.active===String(d.is_active)) &&
    (normalize([d.name,d.code,d.phone,d.tax_code].join(" ")).includes(query) ||
      Boolean(number && (digits(d.phone).includes(number)||digits(d.tax_code).includes(number))))
  );
}

export function check(error:{message:string;code?:string}|null) {
  if(!error)return;
  if(error.code==="23505")throw Error("Mã đã tồn tại. Chưa ghi dữ liệu, hãy kiểm tra lại mã.");
  if(error.message.includes("inactive_sales_rep"))throw Error("Nhân viên không còn hoạt động.");
  if(error.code==="42501")throw Error("Tài khoản không có quyền thực hiện thao tác này.");
  throw Error("Không thể xử lý dữ liệu. Kiểm tra kết nối và phiên đăng nhập.");
}

async function all<T>(fetchRows:(start:number,end:number)=>PromiseLike<{data:T[]|null;error:{message:string}|null}>){
  const rows:T[]=[];
  for(;;){
    const {data,error}=await fetchRows(rows.length,rows.length+499);
    check(error);
    if(!data)throw Error("Không tải được dữ liệu.");
    rows.push(...data);
    if(data.length<500)return rows;
  }
}
export async function load():Promise<DirectoryData>{
  const db=createClient();
  const [dealers,groups,reps]=await Promise.all([
    all((a,b)=>db.from("dealers").select().order("created_at",{ascending:false}).order("code").range(a,b)),
    all((a,b)=>db.from("dealer_groups").select().order("name").order("id").range(a,b)),
    all((a,b)=>db.from("profiles").select("id,full_name,is_active").order("full_name").order("id").range(a,b)),
  ]);
  return {dealers,groups,reps};
}

export function duplicates(rows:Pick<Draft,"phone"|"tax_code">[],phone:string|null,tax:string|null){
  const clean=(value:string|null)=>value?.replace(/[\s().-]/g,"");
  return [
    clean(phone)&&rows.some(d=>clean(d.phone)===clean(phone))?"Trùng số điện thoại":"",
    clean(tax)&&rows.some(d=>clean(d.tax_code)===clean(tax))?"Trùng mã số thuế":""
  ].filter(Boolean);
}

export function errorsFor(row:Draft){
  const errors:string[]=[];
  if(!row.name||!row.address||!row.province)errors.push("Thiếu tên, địa chỉ hoặc tỉnh thành");
  if(!types.some(([k])=>k===row.dealer_type))errors.push("Loại đại lý không hợp lệ");
  if(!row.sales_rep_id)errors.push("Cần một nhân viên phụ trách hợp lệ");
  if(row.email&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(row.email))errors.push("Email không hợp lệ");
  for(const [n,max,label] of [[row.credit_limit,999999999999999,"Hạn mức"],[row.payment_term_days,2147483647,"Số ngày"]] as const){
    if(n!==null&&(!Number.isInteger(n)||n<0||n>max))errors.push(label+" phải là số nguyên từ 0 đến "+max);
  }
  return errors;
}

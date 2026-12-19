import { provinceName } from "./geography";
import { duplicates, errorsFor, status, types, type Dealer, type DirectoryData, type Draft } from "./data";

const headers=["Mã đại lý","Tên đại lý","Loại đại lý","Mã nhóm","Nhân viên phụ trách","Tên pháp lý","Mã số thuế","Người liên hệ","Điện thoại","Email","Địa chỉ","Tỉnh thành","Phường xã","Hạn mức VND","Số ngày thanh toán","Ghi chú","Trạng thái"];
// Keep text cells literal, including manual codes starting with a formula marker.
function escapeCell(value:string|number|null){
  return typeof value==="string" && /^[\s\u0000-\u001f]*[=+@'\-]/.test(value) ? "'"+value : value??"";
}
export function sheet(data:DirectoryData,rows:Dealer[]){
  return [headers,...rows.map(d=>[
    d.code,d.name,d.dealer_type,data.groups.find(g=>g.id===d.dealer_group_id)?.code??"",
    data.reps.find(r=>r.id===d.sales_rep_id)?.full_name??"",d.legal_name,d.tax_code,d.contact_name,
    d.phone,d.email,d.address,d.province,d.ward,d.credit_limit,d.payment_term_days,d.notes,status(d.is_active)
  ].map(escapeCell))];
}
export async function download(data:DirectoryData,rows?:Dealer[]){
  const {default:write}=await import("write-excel-file/browser");
  await write(sheet(data,rows??[]),{columns:headers.map((_,i)=>({width:[1,4,5,10,15].includes(i)?36:22}))})
    .toFile(rows?"TAP-dai-ly.xlsx":"TAP-mau-dai-ly.xlsx");
}

export function validate(rows:unknown[][],data:DirectoryData){
  if(!rows.length||headers.some((h,i)=>rows[0][i]!==h))throw Error("Tiêu đề cột không đúng. Vui lòng dùng tệp mẫu nhập đại lý.");
  if(rows.length>501)throw Error("Tối đa 500 dòng mỗi lần.");
  const seen=new Set(data.dealers.map(d=>d.code));
  const count=new Map<string,number>();
  const values=rows.slice(1).map(row=>headers.map((_,i)=>String(row[i]??"").trim().replace(/^'(?=[=+@'\-])/,"")));
  for(const [code] of values)count.set(code,(count.get(code)??0)+1);
  const result=values.flatMap((cells,index)=>{
    if(!cells.some(Boolean))return [];
    const [code,name,kind,group,rep,legal_name,tax_code,contact_name,phone,email,address,province,ward,credit,days,notes,state]=cells;
    const groupRow=data.groups.find(g=>g.code===group.toUpperCase()&&g.is_active);
    const matches=data.reps.filter(r=>r.is_active&&r.full_name.toLowerCase()===rep.toLowerCase());
    const draft:Draft={
      code,name,dealer_type:types.find(t=>t.includes(kind))?.[0]??"",dealer_group_id:groupRow?.id??null,
      sales_rep_id:matches.length===1?matches[0].id:"",legal_name,tax_code,contact_name,phone,email,address,province:provinceName(province)??"",ward,
      credit_limit:credit?Number(credit):null,payment_term_days:days?Number(days):null,notes,is_active:state!==status(false)
    };
    const errors=errorsFor(draft);
    if(province&&!draft.province)errors.push("Tên tỉnh hoặc thành phố không có trong danh sách 34 tỉnh, thành phố");
    if(!code)errors.push("Thiếu mã đại lý");
    if(seen.has(code))errors.push("Mã đã tồn tại");
    if((count.get(code)??0)>1)errors.push("Mã đại lý bị trùng trong tệp");
    if(group&&!groupRow)errors.push("Nhóm đại lý không hợp lệ hoặc đã ngừng hoạt động");
    if(state&&![status(true),status(false)].includes(state))errors.push("Trạng thái không hợp lệ");
    if([0,6,8].some(i=>rows[index+1][i]!=null&&typeof rows[index+1][i]!=="string"))errors.push("Định dạng mã, mã số thuế và số điện thoại dưới dạng văn bản");
    if([credit,days].some(v=>v&&!/^\d+$/.test(v)))errors.push("Hạn mức và số ngày chỉ được chứa chữ số");
    return [{row:index+2,draft,errors}];
  });
  if(!result.length)throw Error("Tệp không có dữ liệu.");
  return result.map(r=>({...r,warnings:duplicates([...data.dealers,...result.filter(x=>x!==r).map(x=>x.draft)],r.draft.phone,r.draft.tax_code)}));
}
export async function read(file:File,data:DirectoryData){
  if(!/\.xlsx$/i.test(file.name)||file.size>3145728)throw Error("Chọn tệp .xlsx tối đa 3 MB.");
  const {readSheet}=await import("read-excel-file/browser");
  const rows=await readSheet(file).catch(()=>{throw Error("Không đọc được tệp Excel.");});
  return validate(rows,data);
}

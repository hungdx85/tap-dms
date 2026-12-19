import { createClient } from "@/lib/supabase/client";
import type { Json, Tables } from "@/lib/supabase/database.types";

export type DocumentRow = Tables<"quotations"> | Tables<"sales_orders">;
export type Item = Tables<"quotation_items"> | Tables<"sales_order_items">;
export type List = Tables<"price_lists">;
export type Tier = Pick<Tables<"price_list_items">,"product_id"|"min_quantity"|"unit_price">;
export type Price = Pick<Item,"price_list_id"|"price_code"|"system_price"|"min_quantity"> & {scope_type:string};
export const money=(n:number)=>n.toLocaleString("vi-VN")+" ₫";
export const date=(iso:string)=>iso.slice(0,10).split("-").reverse().join("/");
export const today=(plus=0)=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Ho_Chi_Minh"}).format(new Date(Date.now()+plus*86400000));
export const scopes:Record<string,string>={standard:"Bán sỉ",dealer_group:"Nhóm đại lý",dealer:"Đại lý"};
export const payments:Record<string,string>={bank_transfer:"Chuyển khoản",cash:"Tiền mặt",credit:"Trả chậm",cod:"Thu hộ (COD)"};
export const statuses:Record<string,string>={
  pending_sales:"Chờ Sales xác nhận",draft:"Nháp",sent:"Đã gửi",accepted:"Đã chấp nhận",rejected:"Từ chối",expired:"Hết hạn",
  converted:"Đã chuyển đơn",cancelled:"Đã hủy",pending_price_approval:"Chờ duyệt giá",
  confirmed:"Đã xác nhận",processing:"Đang xử lý",shipping:"Đang giao",completed:"Hoàn thành",
  approved:"Đã duyệt",pending:"Chờ duyệt",superseded:"Hết hiệu lực",active:"Có hiệu lực",inactive:"Tạm ngừng",future:"Sắp áp dụng"
};
export function state(d:DocumentRow){
  return "expires_on" in d && d.expires_on<today() && ["draft","sent","accepted"].includes(d.status)?"expired":d.status;
}
export function listState(l:List){
  return !l.is_active?"inactive":l.valid_from>today()?"future":l.valid_until&&l.valid_until<today()?"expired":"active";
}
export const match=(q:string,...parts:string[])=>{
  const plain=(s:string)=>s.toLowerCase().normalize("NFD").replace(/\p{M}/gu,"").replaceAll("đ","d");
  return plain(parts.join(" ")).includes(plain(q.trim()));
};

export async function pages<T>(query:(a:number,b:number)=>PromiseLike<{data:T[]|null;error:unknown}>){
  const rows:T[]=[];
  for(;;){
    const {data,error}=await query(rows.length,rows.length+499);
    if(error||!data)throw Error("Không tải được dữ liệu bán hàng.");
    rows.push(...data);
    if(data.length<500)return rows;
  }
}
export function stockQueries(client:ReturnType<typeof createClient>){
  return [
    pages((a,b)=>client.from("inventory_balances").select().order("product_id").range(a,b)),
    pages((a,b)=>client.from("stock_reservations").select().order("confirmed_at").order("sales_order_id").order("sales_order_item_id").range(a,b))
  ] as const;
}

export function readiness(data:Data,id:string){
  const rows=data.reservations.filter(r=>r.sales_order_id===id&&r.status==="active");
  const missing=rows.reduce((sum,r)=>sum+r.backorder_quantity,0);
  return rows.length ? missing ? "Chờ "+missing+" SP" : "Đủ hàng" : "";
}

export async function load(){
  const client=createClient();
  const [lists,tiers,quotes,orders,quoteItems,orderItems,approvals,products,dealers,groups,profiles,balances,reservations]=await Promise.all([
    pages((a,b)=>client.from("price_lists").select().order("code").range(a,b)),
    pages((a,b)=>client.from("price_list_items").select().eq("is_active",true).order("id").range(a,b)),
    pages((a,b)=>client.from("quotations").select().order("created_at",{ascending:false}).order("number",{ascending:false}).range(a,b)),
    pages((a,b)=>client.from("sales_orders").select().order("created_at",{ascending:false}).order("number",{ascending:false}).range(a,b)),
    pages((a,b)=>client.from("quotation_items").select().order("id").range(a,b)),
    pages((a,b)=>client.from("sales_order_items").select().order("id").range(a,b)),
    pages((a,b)=>client.from("price_approvals").select().order("requested_at",{ascending:false}).order("id").range(a,b)),
    pages((a,b)=>client.from("products").select("id,name,sku,unit,is_active").order("sku").range(a,b)),
    pages((a,b)=>client.from("dealers").select("id,name,code,sales_rep_id,phone,address,ward,province,payment_term_days,is_active").order("code").range(a,b)),
    pages((a,b)=>client.from("dealer_groups").select("id,name,code,is_active").order("code").range(a,b)),
    pages((a,b)=>client.from("profiles").select("id,full_name").order("id").range(a,b)),
    ...stockQueries(client)
  ]);
  return {lists,tiers,quotes,orders,quoteItems,orderItems,approvals,products,dealers,groups,profiles,balances,reservations};
}
export type Data=Awaited<ReturnType<typeof load>>;
export type Run=(op:string,payload:Json,message:string)=>Promise<void>;
export type Props={uid:string;data:Data;manager:boolean;run:Run};
export function lines(data:Data,doc:DocumentRow):Item[]{
  return ("expires_on" in doc?data.quoteItems:data.orderItems).filter(i=>i.document_id===doc.id&&i.revision===doc.revision);
}
export function approval(data:Data,line:Item){
  return data.approvals.find(a=>a.quotation_item_id===line.id||a.sales_order_item_id===line.id||
    ("source_item_id" in line && line.source_item_id && a.quotation_item_id===line.source_item_id));
}
export async function action(op:string,payload:Json){
  const client=createClient();
  const {data,error}=op.startsWith("online.")
    ?await client.rpc("review_online_order",{op:op.slice(7),payload})
    :op.startsWith("stock.")
    ?await client.rpc("stock_action",{op:op.slice(6),payload})
    :await client.rpc("sales_action",{op,payload});
  if(error){
    if(error.code==="P0001")throw Error(error.message);
    if(error.code==="23505")throw Error("Trùng mã hoặc sản phẩm. Kiểm tra lại dữ liệu.");
    if(error.code==="42501")throw Error("Bạn không có quyền thực hiện thao tác này.");
    throw Error("Không thể thực hiện. Kiểm tra dữ liệu, quyền và phiên đăng nhập.");
  }
  return data;
}
export async function lookup(dealer_id:string,product_id:string,quantity:number,day=today()){
  return await action("lookup",{dealer_id,product_id,quantity,date:day}) as Price|null;
}

// VND rounded per line. Use scaled integers in the browser, numeric in PostgreSQL.
export function amounts(price:number,quantity:number,rate:number){
  const net=BigInt(Math.trunc(price))*BigInt(Math.trunc(quantity));
  const vat=(net*BigInt(Math.round(rate*100))+BigInt(5000))/BigInt(10000);
  return {net:Number(net),vat:Number(vat),total:Number(net+vat)};
}

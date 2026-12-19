import type { PanelData } from "@/lib/supabase/panels";
import { createClient } from "@/lib/supabase/client";
import type { Json, Tables } from "@/lib/supabase/database.types";

export type DocumentRow = Tables<"quotations"> | Tables<"sales_orders">;
export type Item = Tables<"quotation_items"> | Tables<"sales_order_items">;
export type List = Tables<"price_lists">;
export type Tier = Pick<Tables<"price_list_items">,"product_id"|"min_quantity"|"unit_price">;
export type Price = Pick<Item,"price_list_id"|"price_code"|"system_price"|"min_quantity"> & {scope_type:string};
import { today } from "@/lib/sales-format";
export { amounts, date, money, payments, scopes, statuses, today } from "@/lib/sales-format";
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

export function readiness(data:Data,id:string){
  const rows=data.reservations.filter(r=>r.sales_order_id===id&&r.status==="active");
  const missing=rows.reduce((sum,r)=>sum+r.backorder_quantity,0);
  return rows.length ? missing ? "Chờ "+missing+" SP" : "Đủ hàng" : "";
}

export type Data=PanelData<"don-hang">;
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
    if(error.code==="23505")throw Error("Mã hoặc sản phẩm bị trùng. Vui lòng kiểm tra lại.");
    if(error.code==="42501")throw Error("Bạn không có quyền thực hiện thao tác này.");
    throw Error("Không thể hoàn tất thao tác. Vui lòng kiểm tra dữ liệu, quyền truy cập và phiên đăng nhập.");
  }
  return data;
}
export async function lookup(dealer_id:string,product_id:string,quantity:number,day=today()){
  return await action("lookup",{dealer_id,product_id,quantity,date:day}) as Price|null;
}

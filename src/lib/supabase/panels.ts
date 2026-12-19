import "server-only";
import type { independentClient } from "./server";

type Client=ReturnType<typeof independentClient>;

// All reads use the current request's bearer token and Postgres RLS.
// Keep stable pagination for datasets above the PostgREST page limit.
async function pages<T>(query:(a:number,b:number)=>PromiseLike<{data:T[]|null;error:unknown}>){
  const rows:T[]=[];
  for(;;){
    const {data,error}=await query(rows.length,rows.length+499);
    if(error||!data)throw Error("Không tải được dữ liệu bán hàng.");
    rows.push(...data);
    if(data.length<500)return rows;
  }
}

const balancesQuery=(client:Client)=>
  pages((a,b)=>client.from("inventory_balances").select().order("product_id").range(a,b));
const reservationsQuery=(client:Client)=>
  pages((a,b)=>client.from("stock_reservations").select().order("confirmed_at").order("sales_order_id").order("sales_order_item_id").range(a,b));

async function catalog(db:Client){
  const [products,categories,brands,images]=await Promise.all([
    pages((a,b)=>db.from("products").select().order("created_at",{ascending:false}).order("sku").range(a,b)),
    pages((a,b)=>db.from("categories").select().order("name").order("id").range(a,b)),
    pages((a,b)=>db.from("brands").select().order("name").order("id").range(a,b)),
    pages((a,b)=>db.from("product_images").select().order("position").order("id").range(a,b)),
  ]);
  return {products,categories,brands,images};
}


async function directory(db:Client){
  const [dealers,groups,reps]=await Promise.all([
    pages((a,b)=>db.from("dealers").select().order("created_at",{ascending:false}).order("code").range(a,b)),
    pages((a,b)=>db.from("dealer_groups").select().order("name").order("id").range(a,b)),
    pages((a,b)=>db.from("profiles").select("id,full_name,is_active").order("full_name").order("id").range(a,b)),
  ]);
  return {dealers,groups,reps};
}


async function inventory(db:Client){
  const [warehouse,products,balances,reservations,docs,items,movements,orders]=await Promise.all([
    db.from("warehouses").select().single(),
    pages((a,b)=>db.from("products").select("id,sku,name,unit,is_active").order("sku").range(a,b)),
    balancesQuery(db),reservationsQuery(db),
    pages((a,b)=>db.from("stock_documents").select().order("created_at",{ascending:false}).order("number",{ascending:false}).range(a,b)),
    pages((a,b)=>db.from("stock_document_items").select().order("id").range(a,b)),
    pages((a,b)=>db.from("stock_movements").select().order("created_at",{ascending:false}).order("id").range(a,b)),
    pages((a,b)=>db.from("sales_orders").select("id,number,dealer_name").order("id").range(a,b))
  ]);
  if(!warehouse.data)throw Error("Không tìm thấy kho.");
  const queue=reservations.filter(r=>r.backorder_quantity>0);
  const byProduct=new Map(balances.map(row=>[row.product_id,row]));
  const waiting=new Map<string,number>();
  for(const r of queue)waiting.set(r.product_id,(waiting.get(r.product_id)??0)+r.backorder_quantity);
  const stock=products.map(p=>{
    const b=byProduct.get(p.id);
    return {...p,physical:b?.on_hand_quantity??0,held:b?.reserved_quantity??0,free:b?.available_quantity??0,
      waiting:waiting.get(p.id)??0};
  });
  return {warehouse:warehouse.data,stock,queue,docs,items,movements,orders};
}

async function sales(client:Client,route:string){
  const pricing=route==="bang-gia";
  const ordersPage=route==="don-hang";
  const [lists,tiers,quotes,orders,quoteItems,orderItems,approvals,products,dealers,groups,profiles,balances,reservations]=await Promise.all([
    pricing?pages((a,b)=>client.from("price_lists").select().order("code").range(a,b)):[],
    pricing?pages((a,b)=>client.from("price_list_items").select("price_list_id,product_id,min_quantity,unit_price").eq("is_active",true).order("id").range(a,b)):[],
    !pricing?pages((a,b)=>client.from("quotations").select().order("created_at",{ascending:false}).order("number",{ascending:false}).range(a,b)):[],
    !pricing?pages((a,b)=>client.from("sales_orders").select().order("created_at",{ascending:false}).order("number",{ascending:false}).range(a,b)):[],
    route==="bao-gia"?pages((a,b)=>client.from("quotation_items").select().order("id").range(a,b)):[],
    ordersPage?pages((a,b)=>client.from("sales_order_items").select().order("id").range(a,b)):[],
    pages((a,b)=>client.from("price_approvals").select().order("requested_at",{ascending:false}).order("id").range(a,b)),
    pages((a,b)=>client.from("products").select("id,name,sku,unit,is_active").order("sku").range(a,b)),
    pages((a,b)=>client.from("dealers").select("id,name,code,sales_rep_id,phone,address,ward,province,payment_term_days,is_active").order("code").range(a,b)),
    pricing?pages((a,b)=>client.from("dealer_groups").select("id,name,code,is_active").order("code").range(a,b)):[],
    pages((a,b)=>client.from("profiles").select("id,full_name").order("id").range(a,b)),
    pricing?[]:balancesQuery(client),
    ordersPage?reservationsQuery(client):[]
  ]);
  return {lists,tiers,quotes,orders,quoteItems,orderItems,approvals,products,dealers,groups,profiles,balances,reservations};
}

export const panels={
  "san-pham":catalog,
  "dai-ly":directory,
  "kho-hang":inventory,
  "bang-gia":(db:Client)=>sales(db,"bang-gia"),
  "bao-gia":(db:Client)=>sales(db,"bao-gia"),
  "don-hang":(db:Client)=>sales(db,"don-hang"),
};
export type Panel=keyof typeof panels;
export type PanelData<K extends Panel>=Awaited<ReturnType<typeof panels[K]>>;

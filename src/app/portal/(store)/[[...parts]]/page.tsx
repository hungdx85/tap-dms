import { notFound, redirect } from "next/navigation";
import { dealerVault } from "@/lib/supabase/portal";
import { library } from "@/lib/documents";
import { DocumentLibrary } from "@/components/document-library";
import Shop, {type Store} from "../../shop";

export default async function Page({params}:PageProps<"/portal/[[...parts]]">){
  const {parts=[]}=await params;
  const [page="san-pham",key]=parts;
  if(parts.length>2||!["san-pham","gio-hang","dat-hang","don-hang","tai-khoan","huong-dan"].includes(page)||
    (key&&!["san-pham","don-hang"].includes(page)))notFound();
  const session=await dealerVault();
  if(!session)redirect("/portal/login");
  const {data,error,status}=await session.client.rpc("portal_action",{op:"view",payload:{}});
  if(status===401||status===403||error?.code==="42501")redirect("/portal/login");
  if(error||!data)throw Error("Không tải được dữ liệu đại lý.");
  const raw=data as unknown as Store;
  // Keep the products needed for cart totals and reordering, including tier prices.
  const orders=page==="don-hang"?raw.orders.filter(o=>!key||o.id===key):[];
  const needed=new Set(Object.keys(raw.cart));
  if(key)orders[0]?.lines.forEach(line=>needed.add(line.id));
  const products=raw.products
    .filter(p=>needed.has(p.id)||(page==="san-pham"&&(!key||key===p.sku)))
    .map(p=>page==="san-pham"&&key===p.sku?p:{...p,specifications:{},images:p.images.slice(0,1)});
  const store={...raw,orders,products};
  return <Shop key={[session.version,store.version,...parts].join("/")} page={page} selected={key} session={session.version} store={store}>
    {page==="huong-dan"&&<DocumentLibrary area="portal" documents={library("dealer")}/>}
  </Shop>;
}

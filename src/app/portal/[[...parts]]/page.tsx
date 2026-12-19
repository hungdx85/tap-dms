import { notFound, redirect } from "next/navigation";
import { dealerSession } from "@/lib/supabase/portal";
import Shop, {type Store} from "../shop";

export default async function Page({params}:PageProps<"/portal/[[...parts]]">){
  const {parts=[]}=await params;
  const [page="san-pham",key]=parts;
  if(parts.length>2||!["san-pham","gio-hang","dat-hang","don-hang","tai-khoan"].includes(page)||
    (key&&!["san-pham","don-hang"].includes(page)))notFound();
  const session=await dealerSession();
  if(!session)redirect("/portal/login");
  const {data,error}=await session.client.rpc("portal_action",{op:"view",payload:{}});
  if(error||!data)throw Error("Không tải được dữ liệu đại lý.");
  const store=data as unknown as Store;
  return <Shop key={[session.version,store.version,...parts].join("/")} page={page} selected={key} session={session.version} store={store}/>;
}

import { NextResponse, type NextRequest } from "next/server";
import { credentials, exclusive, findVault, independentClient, lifetime, register, revoke } from "@/lib/supabase/server";
import { dealerCookie, dealerSession, dealerVault } from "@/lib/supabase/portal";

const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
const deny=(status=403,message="Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.")=>NextResponse.json({message},{status,headers});

export async function GET(req:NextRequest,ctx:RouteContext<"/auth/portal/[op]">){
  const path=req.nextUrl.searchParams.get("path")??"";
  if((await ctx.params).op!=="image"||!/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|webp|png)$/.test(path))return deny();
  const session=await dealerSession();
  if(!session||session.version!==req.nextUrl.searchParams.get("v"))return deny();
  const {data}=await session.client.storage.from("product-images").download(path);
  if(!data||!/^image\/(jpeg|png|webp)$/.test(data.type))return deny(404);
  return new Response(data,{headers:{...headers,"Content-Type":data.type,"Cross-Origin-Resource-Policy":"same-origin"}});
}

export async function POST(req:NextRequest,ctx:RouteContext<"/auth/portal/[op]">){
  const origin=(process.env.VERCEL?"https:":req.nextUrl.protocol)+"//"+req.headers.get("host");
  if(req.headers.get("origin")!==origin||req.headers.get("content-type")!=="application/json")return deny();
  const {op}=await ctx.params;
  const handle=req.cookies.get(dealerCookie)?.value;
  const version=req.headers.get("x-tap-version");
  function changed(value:string){
    const res=NextResponse.json(true,{headers});
    res.cookies.set(dealerCookie,value,{path:"/",httpOnly:true,sameSite:"strict",secure:origin.startsWith("https:"),maxAge:value?lifetime:0});
    return res;
  }
  try{
    const raw=await req.text();
    if(raw.length>16000)return deny(413);
    const body=JSON.parse(raw);
    if(op==="login"){
      if(typeof body.email!=="string"||typeof body.password!=="string")return deny();
      const {data}=await independentClient().auth.signInWithPassword({email:body.email.trim(),password:body.password});
      if(!data.session)return deny(401,"Thông tin đăng nhập không chính xác hoặc tài khoản chưa có quyền truy cập Cổng đại lý.");
      const entry=credentials(data.session);
      if(!(await independentClient(entry.access).rpc("portal_identity")).data){
        await revoke(entry);
        return deny(401,"Thông tin đăng nhập không chính xác hoặc tài khoản chưa có quyền truy cập Cổng đại lý.");
      }
      if(handle)await exclusive(handle,async v=>{
        if(v.entries.length===1){await revoke(v.entries[0]);v.entries=[];}
      });
      return changed(await register(entry));
    }
    if(op==="logout"){
      if(handle&&await exclusive(handle,async v=>{
        if(v.version!==version||v.entries.length!==1)return false;
        await revoke(v.entries[0]);v.entries=[];return true;
      })===false)return deny();
      return changed("");
    }
    if(!["cart","checkout","status"].includes(op))return deny();
    const session=op==="status"?await dealerSession():await dealerVault();
    if(!session||version!==session.version)return deny();
    if(op==="status")return NextResponse.json(true,{headers});
    const {data,error,status}=await session.client.rpc("portal_action",{op,payload:body});
    if(error)return deny(status===401||status===403||error.code==="42501"?403:409,error.code==="P0001"?error.message:"Không thể lưu thay đổi. Vui lòng tải lại trang.");
    if((await findVault(session.handle))?.version!==version)return deny();
    return NextResponse.json(data,{headers});
  }catch{return deny(503,"Không thể kết nối. Vui lòng thử lại.");}
}

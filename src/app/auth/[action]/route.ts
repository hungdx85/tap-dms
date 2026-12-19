import { panels, type Panel } from "@/lib/supabase/panels";
import { NextResponse, type NextRequest } from "next/server";
import { relay } from "@/lib/supabase/request";
import {
  cookieName, credentials, exclusive, findVault, identify, independentClient,
  lifetime, register, revoke, type Vault,
} from "@/lib/supabase/server";

export const runtime="nodejs";

function reply(status:number,message=""){
  const response=NextResponse.json({ok:status===200,message},{status});
  response.headers.set("Cache-Control","private, no-store");
  return response;
}
function stale(){
  const response=reply(409,"Phiên đăng nhập đã thay đổi. Vui lòng tải lại trang.");
  response.headers.set("x-tap-expired","1");
  return response;
}
function changed(request:NextRequest,handle:string,maxAge:number){
  const response=reply(200);
  response.cookies.set(cookieName,handle,{
    path:"/",httpOnly:true,sameSite:"strict",secure:!!process.env.VERCEL||request.nextUrl.protocol==="https:",
    maxAge:Math.max(0,Math.floor(maxAge)),
  });
  for(const {name} of request.cookies.getAll()){
    if(/^sb-jwhekvsqnznlxrycoitk-auth-token(\.\d+)?$/.test(name))response.cookies.delete(name);
  }
  return response;
}
const getActive=(v:Vault)=>v.entries.find(e=>e.uid===v.active);
const unavailable=()=>reply(503,"Không thể xác minh phiên đăng nhập. Vui lòng thử lại.");

export async function POST(request:NextRequest,context:RouteContext<"/auth/[action]">){
  const {action}=await context.params;
  const origin=(process.env.VERCEL?"https:":request.nextUrl.protocol)+"//"+request.headers.get("host");
  if(request.headers.get("origin")!==origin ||
    (action!=="data" && request.headers.get("content-type")!=="application/json"))
    return reply(403,"Yêu cầu không hợp lệ.");
  const handle=request.cookies.get(cookieName)?.value??"";
  const version=request.headers.get("x-tap-version");
  try{
    if(action==="data"||action==="status"||action==="panel"||action==="thumbnails"){
      const vault=await findVault(handle);
      const active=vault&&getActive(vault);
      if(!active||vault.version!==version||!(await identify(active)))return stale();
      if(action==="status")return reply(200);
      let response:Response;
      if(action==="thumbnails"){
        const {paths}=await request.json();
        const valid=/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|webp|png)$/;
        if(!Array.isArray(paths)||!paths.length||paths.length>30||
          paths.some(p=>typeof p!=="string"||!valid.test(p)))return reply(400);
        const {data,error}=await independentClient(active.access).storage
          .from("product-images").createSignedUrls(paths,600);
        if(error)return unavailable();
        response=NextResponse.json(data.map(item=>item.error?null:item.signedUrl));
      }else if(action==="panel"){
        const {panel}=await request.json();
        if(typeof panel!=="string"||!Object.hasOwn(panels,panel))return reply(400);
        response=NextResponse.json(await panels[panel as Panel](independentClient(active.access)));
      }else response=await relay(request,active);
      if((await findVault(handle))?.version!==version)return stale();
      response.headers.set("Cache-Control","private, no-store");
      return response;
    }

    const body=await request.json().catch(()=>null);
    if(action==="login"||action==="add"){
      if(typeof body?.email!=="string"||!body.email.trim()||body.email.length>254||
        typeof body.password!=="string"||!body.password||body.password.length>4096)
        return reply(400,"Vui lòng nhập email và mật khẩu.");
      const prior=await findVault(handle);
      const active=prior&&getActive(prior);
      if(action==="add"&&(!active||prior.version!==version||!(await identify(active))))return stale();
      if(action==="login"&&active&&await identify(active))return reply(409,"Bạn đã đăng nhập. Để dùng thêm tài khoản, hãy về trang chủ, mở menu tài khoản và chọn “Thêm tài khoản”.");
      const {data,error}=await independentClient().auth.signInWithPassword({email:body.email.trim(),password:body.password});
      if(error||!data.session){
        if(error?.status===429)return reply(429,"Bạn đã thử quá nhiều lần. Vui lòng thử lại sau.");
        if(!error?.status||error.status>=500)return unavailable();
        return reply(401,"Email hoặc mật khẩu không chính xác.");
      }
      const entry=credentials(data.session);
      let saved=false;
      try{
        if(!(await identify(entry)))return reply(403,"Tài khoản này chưa có quyền truy cập hệ thống.");
        if(action==="login"){
          if(prior)await exclusive(handle,async vault=>{
            await Promise.all(vault.entries.map(revoke));
            vault.entries=[];
          });
          const key=await register(entry);
          saved=true;
          return changed(request,key,lifetime);
        }
        const response=await exclusive(handle,async(vault,rotate)=>{
          const current=getActive(vault);
          if(!current||version!==vault.version||!(await identify(current)))return stale();
          const old=vault.entries.find(e=>e.uid===entry.uid);
          if(old && await identify(old))return reply(409,"Tài khoản đã có trong danh sách.");
          if(!old&&vault.entries.length>=3)return reply(409,"Thiết bị này đã có đủ 3 tài khoản. Hãy gỡ một tài khoản trước khi thêm tài khoản mới.");
          vault.entries=[...vault.entries.filter(e=>e!==old),entry];
          vault.active=entry.uid;
          return changed(request,rotate(),(vault.expires-Date.now())/1000);
        });
        saved=response?.ok??false;
        return response??stale();
      }finally{
        if(!saved)await revoke(entry);
      }
    }

    if(!["switch","remove","logout","logout-all"].includes(action))return reply(404);
    return await exclusive(handle,async(vault,rotate)=>{
      if(version!==vault.version)return stale();
      let warning=false;
      if(action==="switch"){
        const current=getActive(vault);
        const target=vault.entries.find(e=>e.uid===body?.id);
        const [from,to]=await Promise.all([current&&identify(current),target&&identify(target)]);
        if(!from)return stale();
        if(!target||!to)return reply(403,"Phiên đăng nhập đã hết hạn. Vui lòng thêm lại tài khoản.");
        vault.active=target.uid;
      }else{
        const id=action==="remove"?body?.id:vault.active;
        if(action==="remove"&&(!vault.entries.some(e=>e.uid===id)||id===vault.active))return reply(400);
        const removed=vault.entries.filter(e=>action==="logout-all"||e.uid===id);
        vault.entries=vault.entries.filter(e=>!removed.includes(e));
        warning=(await Promise.all(removed.map(revoke))).includes(false);
        if(!getActive(vault)){
          vault.active="";
          for(const e of vault.entries){
            if(await identify(e)){vault.active=e.uid;break;}
          }
          if(!vault.active)vault.entries=[];
        }
      }
      const response=vault.entries.length?changed(request,rotate(),(vault.expires-Date.now())/1000):changed(request,"",0);
      if(warning)response.headers.set("x-tap-warning","local-only");
      return response;
    })??stale();
  }catch{return unavailable();}
}

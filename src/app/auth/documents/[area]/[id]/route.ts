import { readFile } from "node:fs/promises";
import path from "node:path";
import type { NextRequest } from "next/server";
import { availableDocuments } from "@/lib/documents";
import { cookieName, findVault, identify } from "@/lib/supabase/server";
import { dealerSession } from "@/lib/supabase/portal";

export const runtime="nodejs";

const headers={
  "Cache-Control":"private, no-store, max-age=0",
  "X-Content-Type-Options":"nosniff",
  "X-Frame-Options":"SAMEORIGIN",
  "Content-Security-Policy":"frame-ancestors 'self'",
  "Cross-Origin-Resource-Policy":"same-origin",
  "Referrer-Policy":"no-referrer",
  "Vary":"Cookie",
};
const deny=(status:number)=>new Response(null,{status,headers});

async function authorize(req:NextRequest,area:string){
  // The same browser can hold both cookies. Never fall back to the other realm.
  if(area==="portal"){
    const session=await dealerSession();
    return session&&{handle:session.handle,version:session.version,role:"dealer" as const};
  }
  const handle=req.cookies.get(cookieName)?.value;
  if(!handle)return null;
  const vault=await findVault(handle);
  const entry=vault?.entries.find(item=>item.uid===vault.active);
  if(!vault||!entry)return null;
  const account=await identify(entry);
  return account&&{handle,version:vault.version,role:account.role};
}

export async function GET(req:NextRequest,ctx:RouteContext<"/auth/documents/[area]/[id]">){
  const {area,id}=await ctx.params;
  if((area!=="office"&&area!=="portal")||!/^DOC-00[1-5]$/.test(id))return deny(404);
  try{
    const session=await authorize(req,area);
    if(!session)return deny(401);
    const doc=availableDocuments(session.role).find(item=>item.id===id);
    if(!doc)return deny(403);
    const bytes=await readFile(path.join(process.cwd(),"docs/approved",doc.file));
    if((await findVault(session.handle))?.version!==session.version)return deny(401);
    const mode=req.nextUrl.searchParams.get("download")==="1"?"attachment":"inline";
    const filename=encodeURIComponent(doc.id+" - "+doc.title+".pdf");
    return new Response(new Uint8Array(bytes),{headers:{
      ...headers,
      "Content-Type":"application/pdf",
      "Content-Length":String(bytes.length),
      "Content-Disposition":mode+'; filename="'+doc.file+'"; filename*=UTF-8\'\''+filename,
    }});
  }catch{return deny(503)}
}

import "server-only";
import { createCipheriv, createDecipheriv, createHmac, randomBytes, randomUUID } from "node:crypto";
import { createClient, type Session } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import type { Account, Preview } from "../preview";

export const lifetime = 8 * 60 * 60;
export const cookieName = process.env.VERCEL ? "__Host-tap-preview" : "tap-preview";
export type Entry = {
  uid: string;
  access: string;
  refresh: string;
  expires: number;
};
export type Vault = { entries: Entry[]; active: string; version: string; expires: number };
type StoreArgs = Database["public"]["Functions"]["preview_store"]["Args"];
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

export function independentClient(access?:string) {
  return createClient<Database>(url,publishable,{
    auth: { persistSession:false, autoRefreshToken:false, detectSessionInUrl:false },
    ...(access ? {accessToken: async () => access} : {}),
    global: {fetch:(input,init)=>fetch(input,{...init,cache:"no-store",redirect:"error"})},
  });
}

export function credentials(s:Session): Entry {
  if (!s.expires_at || !s.refresh_token || !s.access_token || !s.user.id) throw Error("Invalid session");
  return {uid:s.user.id,access:s.access_token,refresh:s.refresh_token,expires:s.expires_at*1000};
}

// Separate the DB capability from the encryption key. Neither can be derived
// from the HttpOnly handle alone. Bind every ciphertext to its own handle.
function derive(handle:string, purpose:"lookup"|"seal") {
  const key=process.env.TAP_SESSION_KEY;
  if (!key || !/^[\da-f]{64}$/i.test(key)) throw Error("Missing or invalid TAP_SESSION_KEY");
  return createHmac("sha256",Buffer.from(key,"hex")).update([purpose,url,handle].join(":")).digest();
}
function seal(handle:string,vault:Vault){
  const iv=randomBytes(12);
  const cipher=createCipheriv("aes-256-gcm",derive(handle,"seal"),iv);
  const body=Buffer.concat([cipher.update(JSON.stringify(vault),"utf8"),cipher.final()]);
  return Buffer.concat([iv,cipher.getAuthTag(),body]).toString("base64url");
}
function open(handle:string,blob:string){
  const bytes=Buffer.from(blob,"base64url");
  const decipher=createDecipheriv("aes-256-gcm",derive(handle,"seal"),bytes.subarray(0,12));
  decipher.setAuthTag(bytes.subarray(12,28));
  const json=Buffer.concat([decipher.update(bytes.subarray(28)),decipher.final()]);
  return JSON.parse(json.toString("utf8")) as Vault;
}
const proof=(handle:string)=>derive(handle,"lookup").toString("hex");
export const newHandle=()=>randomBytes(32).toString("hex");

async function store(handle:string,args:Omit<StoreArgs,"proof">,access?:string){
  const {data,error}=await independentClient(access).rpc("preview_store",{...args,proof:proof(handle)});
  if(error)throw Error("Session store unavailable");
  return data;
}

export async function register(entry:Entry){
  const handle=newHandle();
  const vault={active:entry.uid,entries:[entry],version:randomUUID(),expires:Date.now()+lifetime*1000};
  if(await store(handle,{op:"create",ciphertext:seal(handle,vault)},entry.access)!=="ok")throw Error("Registration failed");
  return handle;
}

export async function identify(entry:Entry):Promise<Account|null>{
  // PostgREST verifies the JWT. The RPC checks auth.sessions and the active profile.
  const {data,error,status}=await independentClient(entry.access).rpc("preview_identity");
  if(error && status!==401 && status!==403)throw Error("Identity unavailable");
  if(!data || typeof data!=="object" || Array.isArray(data))return null;
  const {id,name,email,role}=data;
  if(id!==entry.uid || typeof name!=="string" || typeof email!=="string" ||
      (role!=="sales" && role!=="manager" && role!=="admin"))return null;
  return {id,name,email,role};
}

export async function revoke(entry:Entry){
  try {
    const res=await fetch(url+"/auth/v1/logout?scope=local",{
      method:"POST",cache:"no-store",redirect:"error",
      headers:{apikey:publishable,Authorization:"Bearer "+entry.access},
    });
    return res.ok;
  }catch{return false;}
}

const due=(entry:Entry)=>entry.expires<Date.now()+90000;

async function load(handle:string,owner?:string){
  if(!/^[a-f0-9]{64}$/.test(handle))return null;
  for(let n=0;n<24;n++){
    const result=await store(handle,owner?{op:"claim",owner_id:owner}:{op:"read"});
    if(!result)return null;
    if(result!=="busy"){
      const vault=open(handle,result);
      return vault.expires>Date.now()?vault:null;
    }
    await new Promise(resolve=>setTimeout(resolve,100+Math.random()*150));
  }
  throw Error("Session busy");
}

// Refresh and account changes take the same fenced DB lease. Always read
// the newest credentials after claiming, including when another instance won.
export async function exclusive<T>(handle:string,run:(vault:Vault,rotate:()=>string)=>Promise<T>){
  const owner=randomUUID();
  const vault=await load(handle,owner);
  if(!vault)return null;
  let next=handle;
  try {
    for(const entry of [...vault.entries]){
      if(!due(entry))continue;
      const {data,error}=await independentClient().auth.refreshSession({refresh_token:entry.refresh});
      if(error && (!error.status || error.status>=500 || error.status===429))throw Error("Auth temporarily unavailable");
      if(!data.session || data.session.user.id!==entry.uid){
        vault.entries=vault.entries.filter(e=>e!==entry);
      }else Object.assign(entry,credentials(data.session));
    }
    return await run(vault,()=>{vault.version=randomUUID();next=newHandle();return next;});
  } finally {
    const result=await store(handle,!vault.entries.length?{op:"close",owner_id:owner}:{
      op:"save",owner_id:owner,next_proof:proof(next),ciphertext:seal(next,vault),
    });
    if(result!=="ok")throw Error("Session lease expired");
  }
}

export async function findVault(handle:string){
  const vault=await load(handle);
  if(!vault?.entries.some(due))return vault;
  return exclusive(handle,async fresh=>fresh);
}

export async function snapshot(vault:Vault):Promise<Preview|null>{
  const accounts=(await Promise.all(vault.entries.map(identify))).filter((a):a is Account=>!!a);
  const active=accounts.find(a=>a.id===vault.active);
  return active?{...active,accounts,version:vault.version}:null;
}

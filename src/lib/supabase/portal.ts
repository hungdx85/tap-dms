import "server-only";
import { cookies } from "next/headers";
import { findVault, independentClient } from "./server";

export const dealerCookie=process.env.VERCEL?"__Host-tap-dealer":"tap-dealer";

export async function dealerSession(){
  const handle=(await cookies()).get(dealerCookie)?.value;
  if(!handle)return null;
  const vault=await findVault(handle);
  if(!vault||vault.entries.length!==1||vault.active!==vault.entries[0].uid)return null;
  const client=independentClient(vault.entries[0].access);
  const {data}=await client.rpc("portal_identity");
  return data?{client,version:vault.version,handle}:null;
}

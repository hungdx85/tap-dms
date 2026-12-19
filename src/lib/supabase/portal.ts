import "server-only";
import { cookies } from "next/headers";
import { findVault, independentClient } from "./server";

export const dealerCookie=process.env.VERCEL?"__Host-tap-dealer":"tap-dealer";

// Only for calls to portal_action, which checks portal_identity internally.
export async function dealerVault(){
  const handle=(await cookies()).get(dealerCookie)?.value;
  if(!handle)return null;
  const vault=await findVault(handle);
  if(!vault||vault.entries.length!==1||vault.active!==vault.entries[0].uid)return null;
  const client=independentClient(vault.entries[0].access);
  return {client,version:vault.version,handle};
}

export async function dealerSession(){
  const session=await dealerVault();
  if(!session)return null;
  const {data}=await session.client.rpc("portal_identity");
  return data?session:null;
}

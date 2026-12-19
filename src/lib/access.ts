import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cookieName, findVault, snapshot, independentClient } from "./supabase/server";

// Share verification only within this server render (layout and page).
const verifiedRequest = cache(async () => {
  const handle=(await cookies()).get(cookieName)?.value??"";
  const vault=await findVault(handle);
  const preview = vault && await snapshot(vault);
  if (!preview) redirect("/login");
  const active=vault.entries.find(entry=>entry.uid===preview.id);
  if(!active)redirect("/login");
  return {handle,preview,active};
});

export async function requirePreview(){
  return (await verifiedRequest()).preview;
}

// Do not serialize the bearer client or reuse it across requests. A concurrent
// logout or account switch must invalidate pending results before rendering.
export async function withPreview<T>(read:(client:ReturnType<typeof independentClient>)=>Promise<T>){
  const {handle,preview,active}=await verifiedRequest();
  const initial=await read(independentClient(active.access));
  if((await findVault(handle))?.version!==preview.version)redirect("/login");
  return {preview,initial};
}

import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cookieName, findVault, snapshot } from "./supabase/server";

export async function requirePreview() {
  const vault = await findVault((await cookies()).get(cookieName)?.value ?? "");
  const preview = vault && await snapshot(vault);
  if (!preview) redirect("/login");
  return preview;
}

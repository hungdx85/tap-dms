import "server-only";
import type { User } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";

export function canPreview(user: User) {
  // A public sign-up must not grant access to the administration preview.
  const previewId = process.env.TAP_PREVIEW_USER_ID?.trim();
  return Boolean(previewId && user.id === previewId);
}

export async function requireUser() {
  const client = await createClient();
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user) redirect("/login");
  if (!canPreview(user)) redirect("/login?denied=1");
  return user.email ?? "Tài khoản TAP";
}

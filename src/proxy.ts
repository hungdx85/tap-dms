import { NextResponse, type NextRequest } from "next/server";
import { requestClient } from "@/lib/supabase/request";

export async function proxy(request: NextRequest) {
  const { client, finish } = requestClient(request);
  // Refresh before rendering. Pages independently verify the user with Auth.
  const { data, error } = await client.auth.getClaims();
  if (request.nextUrl.pathname !== "/login" && (error || !data?.claims.sub)) {
    return finish(NextResponse.redirect(new URL("/login", request.url)));
  }
  return finish(NextResponse.next({ request }));
}

export const config = {
  matcher: ["/((?!_next/|auth/|favicon.ico).*)"],
};

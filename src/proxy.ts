import { NextResponse, type NextRequest } from "next/server";

// Fast redirect only. Server pages and API routes independently validate the session.
export function proxy(request: NextRequest) {
  const response = request.nextUrl.pathname !== "/login" && !request.cookies.has(process.env.VERCEL ? "__Host-tap-preview" : "tap-preview")
    ? NextResponse.redirect(new URL("/login", request.url))
    : NextResponse.next();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: ["/((?!_next/|auth/|favicon.ico).*)"],
};

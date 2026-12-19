import { NextResponse, type NextRequest } from "next/server";

// Fast redirect only. Server pages and API routes independently validate the session.
export function proxy(request: NextRequest) {
  const path=request.nextUrl.pathname;
  const portal=path==="/portal"||path.startsWith("/portal/");
  const login=portal?"/portal/login":"/login";
  const cookie=(process.env.VERCEL?"__Host-":"")+(portal?"tap-dealer":"tap-preview");
  const response=path!==login&&!request.cookies.has(cookie)
    ? NextResponse.redirect(new URL(login,request.url))
    : NextResponse.next();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: ["/((?!_next/|auth/|(?:favicon[.]ico|icon[.]svg|apple-icon[.]png)$).*)"],
};

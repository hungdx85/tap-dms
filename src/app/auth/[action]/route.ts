import { NextResponse, type NextRequest } from "next/server";
import { relay } from "@/lib/supabase/request";
import { cookieName, findVault, forget, identify, independentClient, lifetime, rotate, verify, type Vault } from "@/lib/supabase/server";

function reply(status: number, message = "") {
  const response = NextResponse.json({ ok: status === 200, message }, { status });
  response.headers.set("Cache-Control","private, no-store");
  return response;
}
function stale() {
  const response = reply(409,"Phiên đã thay đổi. Hãy tải lại trang.");
  response.headers.set("x-tap-expired","1");
  return response;
}

export async function POST(request: NextRequest, context: RouteContext<"/auth/[action]">) {
  const { action } = await context.params;
  if (request.headers.get("origin") !== request.nextUrl.protocol + "//" + request.headers.get("host") ||
      (action !== "data" && request.headers.get("content-type") !== "application/json")) {
    return reply(403,"Yêu cầu không hợp lệ.");
  }
  const key = request.cookies.get(cookieName)?.value ?? "";
  const existing = findVault(key);
  const vault: Vault = existing ?? { entries:new Map(), active:"", version:"",
    expires:Date.now()+lifetime*1000, busy:false };
  const version = request.headers.get("x-tap-version");
  const active = vault.entries.get(vault.active);
  if (action !== "login" && (!active || version !== vault.version)) return stale();
  const unavailable = () => reply(503,"Không thể xác minh phiên. Vui lòng thử lại.");
  if (action === "data" || action === "status") {
    try {
      if (!active || !(await verify(active)) || version !== vault.version || vault.busy) return stale();
      if (action === "status") return reply(200);
      const response = await relay(request, active);
      return version === vault.version && !vault.busy ? response : stale();
    } catch { return unavailable(); }
  }
  if (vault.busy) return reply(409,"Đang thay đổi tài khoản. Hãy thử lại.");
  vault.busy = true;
  try {
    const body = await request.json().catch(()=>null);
    const response = reply(200);
    if (action === "login" || action === "add") {
      if (typeof body?.email !== "string" || !body.email.trim() || body.email.length > 254 ||
          typeof body.password !== "string" || !body.password || body.password.length > 4096)
        return reply(400,"Vui lòng nhập email và mật khẩu.");
      if (action === "add" && (!active || !(await verify(active)))) return stale();
      if (action === "login" && active && await verify(active))
        return reply(409,"Đã đăng nhập. Về trang chủ và chọn Thêm tài khoản.");
      const client = independentClient();
      const { error } = await client.auth.signInWithPassword({email:body.email.trim(),password:body.password});
      if (error) {
        if (error.status === 429) return reply(429,"Quá nhiều lần thử. Vui lòng thử lại sau.");
        if (!error.status || error.status >= 500) return unavailable();
        return reply(401,"Email hoặc mật khẩu không chính xác.");
      }
      const account = await identify(client);
      if (!account) {
        await client.auth.signOut({scope:"local"});
        return reply(403,"Tài khoản chưa được cấp quyền xem thử.");
      }
      if (action === "login") {
        await Promise.all([...vault.entries.values()].map(e=>e.client.auth.signOut({scope:"local"})));
        vault.entries.clear();
      }
      const old = vault.entries.get(account.id);
      if (old && await verify(old)) {
        await client.auth.signOut({scope:"local"});
        return reply(409,"Tài khoản đã có trong danh sách.");
      }
      if (!old && vault.entries.size >= 3) {
        await client.auth.signOut({scope:"local"});
        return reply(409,"Đã đủ ba tài khoản.");
      }
      vault.entries.set(account.id,{client,account});
      vault.active = account.id;
      response.cookies.set(cookieName,rotate(key,vault),{
        path:"/", httpOnly:true, sameSite:"strict", secure:request.nextUrl.protocol==="https:",
        maxAge:Math.max(1,Math.floor((vault.expires-Date.now())/1000)),
      });
      // Retire the previous single-session SSR cookie on first login.
      for (const {name} of request.cookies.getAll()) {
        if (/^sb-jwhekvsqnznlxrycoitk-auth-token(\.\d+)?$/.test(name)) response.cookies.delete(name);
      }
    } else if (action === "switch") {
      const target = vault.entries.get(body?.id);
      if (!active || !(await verify(active))) return stale();
      if (!target || !(await verify(target))) return reply(403,"Phiên đã hết hạn. Vui lòng thêm lại tài khoản.");
      vault.active = target.account.id;
    } else if (["remove","logout","logout-all"].includes(action)) {
      const id = action === "remove" ? body?.id : vault.active;
      if (!vault.entries.has(id) || (action === "remove" && id === vault.active)) return reply(400);
      const ids = action === "logout-all" ? [...vault.entries.keys()] : [id];
      let failed = false;
      for (const uid of ids) {
        const entry = vault.entries.get(uid)!;
        vault.entries.delete(uid);
        try {
          if ((await entry.client.auth.signOut({scope:"local"})).error) failed = true;
        } catch { failed = true; }
      }
      if (!vault.entries.has(vault.active)) {
        vault.active = "";
        for (const [uid,entry] of vault.entries) {
          if (await verify(entry)) { vault.active = uid; break; }
        }
      }
      if (!vault.active) {
        forget(key);
        response.cookies.delete(cookieName);
      }
      if (failed) response.headers.set("x-tap-warning","local-only");
    } else return reply(404);
    vault.version = crypto.randomUUID();
    return response;
  } catch { return unavailable(); }
  finally { vault.busy = false; }
}

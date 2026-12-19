import { NextResponse, type NextRequest } from "next/server";
import { requestClient } from "@/lib/supabase/request";
import { canPreview } from "@/lib/access";

function failure(message: string, status: number) {
  return NextResponse.json({ message }, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: NextRequest, context: RouteContext<"/auth/[action]">) {
  const origin = request.headers.get("origin");
  if (!origin || origin !== request.nextUrl.protocol + "//" + request.headers.get("host") ||
      request.headers.get("content-type") !== "application/json") {
    return failure("Yêu cầu không hợp lệ.", 403);
  }
  const { action } = await context.params;
  const { client, finish } = requestClient(request);
  const unavailable = () => failure("Không thể kết nối dịch vụ xác thực. Vui lòng thử lại.", 503);
  try {
    if (action === "logout") {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) return finish(unavailable());
    } else if (action === "login") {
      const body = await request.json().catch(() => null);
      if (typeof body?.email !== "string" || !body.email.trim() || body.email.length > 254 ||
          typeof body.password !== "string" || !body.password || body.password.length > 4096) {
        return failure("Vui lòng nhập email và mật khẩu.", 400);
      }
      const { data, error } = await client.auth.signInWithPassword({
        email: body.email.trim(), password: body.password,
      });
      if (error || !data.user) {
        if (error?.status === 429) return failure("Quá nhiều lần thử. Vui lòng thử lại sau.", 429);
        if (!error?.status || error.status >= 500) return unavailable();
        return failure("Email hoặc mật khẩu không chính xác.", 401);
      }
      if (!canPreview(data.user)) {
        await client.auth.signOut({ scope: "local" });
        return failure("Tài khoản chưa được cấp quyền xem thử.", 403);
      }
    } else {
      return failure("Không tìm thấy thao tác.", 404);
    }
    return finish(NextResponse.json({ ok: true }));
  } catch {
    return unavailable();
  }
}

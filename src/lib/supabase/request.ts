import "server-only";
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "./database.types";

// Keep every cookie batch and the cache headers delivered on the first write.
export function requestClient(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !key) throw new Error("Thiếu cấu hình Supabase");

  const changes = new NextResponse();
  const client = createServerClient<Database>(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(batch, headers) {
        for (const { name, value, options } of batch) {
          request.cookies.set(name, value);
          changes.cookies.set(name, value, options);
        }
        for (const [name, value] of Object.entries(headers)) {
          changes.headers.set(name, value);
        }
      },
    },
  });

  function finish(response: NextResponse) {
    response.headers.set("Cache-Control", "private, no-store");
    for (const [name, value] of changes.headers) {
      if (name !== "set-cookie") response.headers.set(name, value);
    }
    for (const cookie of changes.cookies.getAll()) response.cookies.set(cookie);
    return response;
  }
  return { client, finish };
}

import type { Panel, PanelData } from "./panels";
import "client-only";
import { createClient as sdk } from "@supabase/supabase-js";
import type { Database } from "./database.types";

export function createClient() {
  const version = document.querySelector<HTMLElement>("[data-preview]")?.dataset.preview;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  return sdk<Database>(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    accessToken: async () => null,
    global: {
      async fetch(input, init) {
        const request = new Request(input, init);
        const target = new URL(request.url);
        if (!version || target.origin !== new URL(url).origin) throw Error("Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.");
        // Signed PUT bypasses the function payload limit. No user bearer or app cookie.
        if (request.method === "PUT" && target.pathname.startsWith("/storage/v1/object/upload/sign/product-images/") && target.searchParams.has("token")) {
          return fetch(request,{credentials:"omit",redirect:"error",cache:"no-store"});
        }
        const headers = new Headers(request.headers);
        headers.delete("authorization");
        headers.delete("apikey");
        headers.set("x-tap-version", version);
        headers.set("x-tap-method", request.method);
        headers.set("x-tap-path", target.pathname + target.search);
        const result = await fetch("/auth/data", {
          method: "POST", headers, cache: "no-store", signal: request.signal,
          body: request.body ? await request.arrayBuffer() : undefined,
        });
        if (result.headers.has("x-tap-expired")) {
          window.location.reload();
          throw Error("Phiên đăng nhập đã thay đổi. Vui lòng tải lại trang.");
        }
        return result;
      },
    },
  });
}

export async function reloadPanel<K extends Panel>(panel:K):Promise<PanelData<K>>{
  const version=document.querySelector<HTMLElement>("[data-preview]")?.dataset.preview;
  if(!version)throw Error("Không tìm thấy phiên đăng nhập. Vui lòng đăng nhập lại.");
  const response=await fetch("/auth/panel",{
    method:"POST",cache:"no-store",headers:{"content-type":"application/json","x-tap-version":version},
    body:JSON.stringify({panel})
  });
  if(response.headers.has("x-tap-expired"))location.reload();
  if(!response.ok)throw Error("Không tải được dữ liệu.");
  return response.json();
}

import "server-only";
import type { NextRequest } from "next/server";
import type { Entry } from "./server";

// Relay only the database and private image operations used by the preview.
// Never relay an arbitrary host, client bearer token, Auth operation or redirect.
export async function relay(request: NextRequest, entry: Entry) {
  const method = request.headers.get("x-tap-method") ?? "";
  const path = request.headers.get("x-tap-path") ?? "";
  const endpoint = path.split("?")[0];
  const table = /^\/rest\/v1\/(products|categories|brands|product_images|profiles|dealers|dealer_groups|price_lists|price_list_items|quotations|quotation_items|sales_orders|sales_order_items|price_approvals|warehouses|inventory_balances|stock_documents|stock_document_items|stock_movements|stock_reservations)$/;
  const rpc = /^\/rest\/v1\/rpc\/(business_summary|stock_action|sales_action|save_product_gallery)$/;
  const image = /^\/storage\/v1\/object\/(sign\/)?product-images\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|webp|png)$/;
  if (!((table.test(endpoint) && ["GET","POST","PATCH"].includes(method)) ||
    (method === "POST" && (rpc.test(endpoint) || image.test(endpoint))) ||
    (method === "DELETE" && endpoint === "/storage/v1/object/product-images"))) {
    return new Response(null, { status: 403 });
  }
  const { data: { session } } = await entry.client.auth.getSession();
  if (!session || session.user.id !== entry.account.id) return new Response(null,{status:401});
  const headers = new Headers({
    apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    Authorization: "Bearer " + session.access_token,
  });
  for (const key of ["content-type","accept","prefer","range","range-unit","x-upsert","cache-control"]) {
    const value = request.headers.get(key);
    if (value) headers.set(key,value);
  }
  const result = await fetch(new URL(path, process.env.NEXT_PUBLIC_SUPABASE_URL!), {
    method, headers, cache: "no-store", redirect: "error",
    body: method === "GET" ? undefined : await request.arrayBuffer(),
  });
  const output = new Headers({"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"});
  for (const key of ["content-type","content-range"]) {
    const value = result.headers.get(key);
    if (value) output.set(key,value);
  }
  return new Response(result.body, { status: result.status, headers: output });
}

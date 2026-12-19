import type { Tables, TablesInsert } from "@/lib/supabase/database.types";
import { createClient, reloadPanel } from "@/lib/supabase/client";

export type Product = Tables<"products">;
export type Category = Tables<"categories">;
export type Brand = Tables<"brands">;
export type Photo = Tables<"product_images">;
export type CatalogData = {
  products: Product[];
  categories: Category[];
  brands: Brand[];
  images: Photo[];
};
export type Save = (task: () => Promise<string>) => Promise<void>;
export type Draft = TablesInsert<"products">;

export function check(error: {code?:string;message:string}|null) {
  if (!error) return;
  if (error.code === "23505") throw Error("Mã đã tồn tại. Vui lòng chọn mã khác.");
  if (error.message.includes("category_cycle")) throw Error("Không thể chọn chính danh mục này hoặc danh mục con của nó làm danh mục cha.");
  if (error.code === "42501") throw Error("Bạn không có quyền thực hiện thao tác này.");
  throw Error("Không thể tải hoặc lưu dữ liệu. Vui lòng kiểm tra kết nối và phiên đăng nhập.");
}

export const loadCatalog=()=>reloadPanel("san-pham");

export function tree(items: Category[],parent:string|null=null,depth=0): (Category & {depth:number})[] {
  return items.filter(c=>c.parent_id===parent).flatMap(c=>[{...c,depth},...tree(items,c.id,depth+1)]);
}

export function filterProducts(data:CatalogData,query:string,category:string,brand:string,status:string){
  const normalize=(s:string)=>s.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replaceAll("đ","d");
  const ids = new Set([category,...tree(data.categories,category).map(c=>c.id)]);
  return data.products.filter(p=>
    (!category||ids.has(p.category_id))&&(!brand||p.brand_id===brand)&&
    (!status||String(p.is_active)===status)&&
    normalize([p.sku,p.name,p.model].join(" ")).includes(normalize(query.trim()))
  );
}

export const statusLabel=(on:boolean)=>on?"Đang kinh doanh":"Ngừng kinh doanh";
export const bucket=()=>createClient().storage.from("product-images");

export async function uploadImage(path:string,file:File) {
  const storage=bucket();
  const signed=await storage.createSignedUploadUrl(path,{upsert:false});
  if(signed.error)return signed;
  return storage.uploadToSignedUrl(path,signed.data.token,file,{upsert:false});
}

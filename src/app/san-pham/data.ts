import type { Tables, TablesInsert } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/client";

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
  if (error.message.includes("category_cycle")) throw Error("Danh mục cha tạo vòng lặp.");
  if (error.code === "42501") throw Error("Bạn không có quyền thực hiện thao tác này.");
  throw Error("Không thể lưu hoặc đọc dữ liệu. Kiểm tra kết nối và phiên đăng nhập.");
}

async function pages<T>(fetchPage:(start:number,end:number)=>PromiseLike<{data:T[]|null;error:{message:string}|null}>) {
  const all:T[]=[];
  for (;;) {
    const {data,error}=await fetchPage(all.length,all.length+499);
    check(error);
    if (!data) throw Error("Không thể tải danh sách.");
    all.push(...data);
    if (data.length<500) return all;
  }
}

export async function loadCatalog():Promise<CatalogData> {
  const db=createClient();
  const [products,categories,brands,images]=await Promise.all([
    pages((a,b)=>db.from("products").select().order("created_at",{ascending:false}).order("sku").range(a,b)),
    pages((a,b)=>db.from("categories").select().order("name").order("id").range(a,b)),
    pages((a,b)=>db.from("brands").select().order("name").order("id").range(a,b)),
    pages((a,b)=>db.from("product_images").select().order("position").order("id").range(a,b)),
  ]);
  return {products,categories,brands,images};
}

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

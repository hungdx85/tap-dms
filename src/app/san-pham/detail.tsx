import { useState } from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { statusLabel, type Product, type CatalogData } from "./data";
import { illustrative, Thumbnail } from "./gallery";

export function Detail({item,data,edit}:{item:Product;data:CatalogData;edit? :()=>void}){
  const photos=data.images.filter(i=>i.product_id===item.id);
  const [current,setCurrent]=useState(photos.find(p=>p.is_primary)??photos[0]);
  const category=data.categories.find(c=>c.id===item.category_id);
  const maker=data.brands.find(b=>b.id===item.brand_id);
  const rows=[
    ["SKU",item.sku],["Trạng thái",statusLabel(item.is_active)],["Danh mục",category?.name],
    ["Thương hiệu",data.brands.find(b=>b.id===item.brand_id)?.name],["Mã mẫu",item.model],
    ["Mã sản phẩm của hãng (P/N)",item.part_number],["Mã vạch",item.barcode],["Đơn vị",item.unit],
    ["Xuất xứ",item.origin],["Bảo hành",item.warranty_months+" tháng"],
    ["Ngày tạo",new Date(item.created_at).toLocaleString("vi-VN")],
    ["Cập nhật",new Date(item.updated_at).toLocaleString("vi-VN")],
  ];
  return <>
    <div className="hero-photo"><Thumbnail key={current?.id} path={current?.object_path} fallback={category?.image_path} code={category?.code}/></div>
    {illustrative(current?.object_path)&&<p className="caption">Ảnh chỉ mang tính minh họa và có thể khác sản phẩm thực tế.</p>}
    <div className="photos">{photos.map(p=><button key={p.id} title={p.is_primary?"Ảnh chính":"Xem ảnh"} aria-pressed={current?.id===p.id} onClick={()=>setCurrent(p)}><Thumbnail path={p.object_path}/></button>)}</div>
    <dl className="fields">{rows.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{k==="Thương hiệu"&&maker?<span className="identity"><Thumbnail path={maker.logo_path} brand={maker.name}/>{maker.name}</span>:v||"—"}</dd></div>)}</dl>
    <h3>Mô tả</h3><p className="whitespace-pre-line">{item.description||"Chưa có mô tả"}</p>
    <h3>Thông số kỹ thuật</h3>
    {Object.entries(item.specifications).map(([k,v])=><p key={k}>{k} · <b>{String(v)}</b></p>)}
    {edit&&<footer><Button className="primary" onClick={edit}><Pencil/>Chỉnh sửa</Button></footer>}
  </>;
}

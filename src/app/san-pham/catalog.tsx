"use client";

import { useEffect, useState } from "react";
import { Dialog } from "radix-ui";
import { Boxes, ChevronLeft, ChevronRight, Download, Eye, FolderTree, Pencil, Plus, Power, Search, Tags, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { check, filterProducts, loadCatalog, statusLabel, tree, type CatalogData, type Product, type Save } from "./data";
import { illustrative, Thumbnail } from "./gallery";
import { Detail } from "./detail";
import { DirectoryForm, ProductForm } from "./forms";
import { Importer } from "./importer";
import { download } from "./excel";

const tabs=[
  {key:"products",name:"Sản phẩm",icon:Boxes},
  {key:"categories",name:"Danh mục",icon:FolderTree},
  {key:"brands",name:"Thương hiệu",icon:Tags},
] as const;
type Tab=typeof tabs[number]["key"];
type Modal={kind:"edit"|"view"|"import"|"toggle";id?:string};
const blank={q:"",cat:"",brand:"",status:""};

export default function Catalog({editable}:{editable:boolean}){
  const [data,setData]=useState<CatalogData>();
  const [tab,setTab]=useState<Tab>("products");
  const [filter,setFilter]=useState(blank);
  const [page,setPage]=useState(1);
  const [modal,setModal]=useState<Modal>();
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [busy,setBusy]=useState(false);

  useEffect(()=>{
    let active=true;
    loadCatalog().then(d=>{if(active)setData(d)}).catch(()=>{if(active)setError("Không tải được dữ liệu. Kiểm tra phiên đăng nhập và thử lại.")});
    return ()=>{active=false};
  },[]);
  if(!data)return <section className="panel" role="status">{error||"Đang tải sản phẩm…"} {error&&<Button onClick={()=>location.reload()}>Thử lại</Button>}</section>;

  function open(next?:Modal){if(next&&!editable&&next.kind!=="view")return;setError("");setNotice("");setModal(next)}
  function change(next:Partial<typeof blank>){setFilter({...filter,...next});setPage(1)}
  const save:Save=async task=>{
    if(busy)return;
    setBusy(true);setError("");
    try {
      const result=await task();
      setModal(undefined);setNotice(result);
      try {setData(await loadCatalog());setPage(1);}
      catch {setError("Thay đổi đã lưu. Tải lại trang để cập nhật danh sách.");}
    }catch(e){setError(e instanceof Error?e.message:"Không lưu được dữ liệu.");}
    finally{setBusy(false);}
  };
  const products=tab==="products";
  const label=tabs.find(t=>t.key===tab)?.name.toLowerCase();
  const selected=data[tab].find(p=>p.id===modal?.id);
  const product=data.products.find(p=>p.id===modal?.id);
  const directory=(tab==="categories"?tree(data.categories):data.brands.map(b=>({...b,depth:0})))
    .filter(row=>(row.code+" "+row.name).toLowerCase().includes(filter.q.trim().toLowerCase()));
  const rows=filterProducts(data,filter.q,filter.cat,filter.brand,filter.status);
  const pages=Math.max(1,Math.ceil(rows.length/10));
  const start=(page-1)*10;

  function actions(id:string,active:boolean){
    return <div className="actions">
      {products&&<button title="Xem chi tiết" onClick={()=>open({kind:"view",id})}><Eye/></button>}
      {editable&&<>
      <button title="Chỉnh sửa" onClick={()=>open({kind:"edit",id})}><Pencil/></button>
      <button title={active?"Ngừng hoạt động":"Kích hoạt"} onClick={()=>open({kind:"toggle",id})}><Power/></button>
      </>}
    </div>;
  }
  function productRow(p:Product){
    const category=data?.categories.find(c=>c.id===p.category_id);
    const maker=data?.brands.find(b=>b.id===p.brand_id);
    const images=data?.images.filter(i=>i.product_id===p.id);
    const image=images?.find(i=>i.is_primary)??images?.[0];
    return <tr key={p.id}>
      <td><button className="identity" onClick={()=>open({kind:"view",id:p.id})}>
        <Thumbnail key={image?.object_path} path={image?.object_path} fallback={category?.image_path} code={category?.code}/>
        <span><strong>{p.name}</strong><small>{p.sku}{illustrative(image?.object_path)&&" · Minh họa"}</small></span>
      </button></td>
      <td data-label="Danh mục">{category?.name}</td>
      <td data-label="Thương hiệu">{maker&&<span className="identity"><Thumbnail path={maker.logo_path} brand={maker.name}/>{maker.name}</span>}</td>
      <td data-label="Model">{p.model||"—"}</td>
      <td data-label="Đơn vị">{p.unit}</td>
      <td data-label="Bảo hành">{p.warranty_months} tháng</td>
      <td><span className={"flag "+(p.is_active?"on":"")}>{statusLabel(p.is_active)}</span></td>
      <td>{actions(p.id,p.is_active)}</td>
    </tr>;
  }

  return <div className="catalog">
    <div className="catalog-head">
      <h1>Sản phẩm</h1>
      <div className="buttons">
        {products&&<>
          {editable&&<Button variant="outline" onClick={()=>open({kind:"import"})}><Upload/>Nhập Excel</Button>}
          <Button variant="outline" disabled={!rows.length} onClick={()=>download(data,rows).catch(()=>setError("Không xuất được tệp Excel."))}><Download/>Xuất Excel</Button>
        </>}
        {editable&&<Button className="primary" onClick={()=>open({kind:"edit"})}><Plus/>Thêm {label}</Button>}
      </div>
    </div>
    <nav className="catalog-tabs">{tabs.map(({key,name,icon:Icon})=>
      <button key={key} aria-pressed={tab===key} onClick={()=>{setTab(key);setFilter(blank);setPage(1);open()}}>
        <Icon size={17}/>{name}<span>{data[key].length}</span>
      </button>)}</nav>
    {notice&&<div className="notice" role="status">{notice}</div>}
    {!modal&&error&&<p role="alert">{error}</p>}
    <section className="panel records">
      <div className="filters">
        <label><Search size={17}/><input aria-label="Tìm kiếm" placeholder={products?"Tìm SKU, tên sản phẩm, model…":"Tìm mã hoặc tên…"} value={filter.q} onChange={e=>change({q:e.target.value})}/></label>
        {products&&<>
          <select aria-label="Danh mục" value={filter.cat} onChange={e=>change({cat:e.target.value})}><option value="">Tất cả danh mục</option>
            {tree(data.categories).map(c=><option key={c.id} value={c.id}>{"— ".repeat(c.depth)}{c.name}</option>)}
          </select>
          <select aria-label="Thương hiệu" value={filter.brand} onChange={e=>change({brand:e.target.value})}><option value="">Tất cả thương hiệu</option>
            {data.brands.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <select aria-label="Trạng thái" value={filter.status} onChange={e=>change({status:e.target.value})}>
            <option value="">Tất cả trạng thái</option><option value="true">Đang kinh doanh</option><option value="false">Ngừng kinh doanh</option>
          </select>
        </>}
        {Object.values(filter).some(Boolean)&&<button title="Xóa bộ lọc" onClick={()=>change(blank)}><X size={18}/></button>}
      </div>
      <div className="overflow-x-auto">
        {products?<table><thead><tr>{["Sản phẩm / SKU","Danh mục","Thương hiệu","Model","Đơn vị","Bảo hành","Trạng thái","Thao tác"].map(k=><th key={k}>{k}</th>)}</tr></thead>
          <tbody>{rows.slice(start,start+10).map(productRow)}</tbody>
        </table>:<table>
          <thead><tr><th>Tên {label}</th><th>Mã</th><th>Mô tả</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
          <tbody>{directory.map(c=><tr key={c.id}>
            <td><button className="identity font-semibold" style={{paddingLeft:c.depth*18}} disabled={!editable} onClick={()=>open({kind:"edit",id:c.id})}>{"image_path" in c?<Thumbnail code={c.code} path={c.image_path}/>:<Thumbnail brand={c.name} path={c.logo_path}/>}{c.name}</button></td>
            <td data-label="Mã">{c.code}</td><td data-label="Mô tả">{c.description||"—"}</td>
            <td><span className={"flag "+(c.is_active?"on":"")}>{c.is_active?"Hoạt động":"Tạm ngừng"}</span></td>
            <td>{actions(c.id,c.is_active)}</td>
          </tr>)}</tbody>
        </table>}
      </div>
      {!(products?rows:directory).length&&<p className="p-10 text-center text-slate-500">Không tìm thấy kết quả phù hợp.</p>}
      {products&&<footer>
        <span>{rows.length?start+1:0}–{Math.min(start+10,rows.length)} / {rows.length} sản phẩm</span>
        <div className="buttons">
          <Button title="Trang trước" variant="outline" size="icon" disabled={page===1} onClick={()=>setPage(page-1)}><ChevronLeft/></Button>
          {page} / {pages}
          <Button title="Trang sau" variant="outline" size="icon" disabled={page===pages} onClick={()=>setPage(page+1)}><ChevronRight/></Button>
        </div>
      </footer>}
    </section>
    <Dialog.Root open={!!modal} onOpenChange={v=>{if(!v&&!busy)open()}}>
      {modal&&<Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-slate-950/45"/>
        <Dialog.Content className="catalog product-dialog" aria-describedby={undefined} onInteractOutside={e=>e.preventDefault()}>
          <div className="modal-top">
            <Dialog.Title>{modal.kind==="import"?"Nhập sản phẩm từ Excel":modal.kind==="toggle"||modal.kind==="view"?selected?.name:(selected?"Sửa ":"Thêm ")+label}</Dialog.Title>
            <Dialog.Close disabled={busy} aria-label="Đóng"><X size={20}/></Dialog.Close>
          </div>
          <fieldset disabled={busy} className="min-w-0">
            {modal.kind==="import"&&<Importer data={data} save={save}/>}
            {modal.kind==="view"&&product&&<Detail item={product} data={data} edit={editable?()=>open({kind:"edit",id:product.id}):undefined}/>}
            {modal.kind==="edit"&&(tab==="products"?<ProductForm item={product} data={data} save={save}/>:<DirectoryForm kind={tab} categories={data.categories} item={data[tab].find(row=>row.id===modal.id)} save={save}/>)}
            {modal.kind==="toggle"&&selected&&<>
              <p>{selected.is_active?"Ngừng hoạt động":"Kích hoạt lại"} {label} này?</p>
              <footer><Button className="primary" onClick={()=>save(async()=>{
                check((await createClient().from(tab).update({is_active:!selected.is_active}).eq("id",selected.id).select("id").single()).error);
                return "Đã cập nhật trạng thái "+selected.name;
              })}>Xác nhận</Button></footer>
            </>}
          </fieldset>
          {busy&&<p role="status">Đang lưu…</p>}
          {error&&<p role="alert">{error}</p>}
        </Dialog.Content>
      </Dialog.Portal>}
    </Dialog.Root>
  </div>;
}

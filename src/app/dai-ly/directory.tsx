"use client";

import { useEffect, useState } from "react";
import { Dialog } from "radix-ui";
import { Users, ChevronLeft, ChevronRight, Download, Eye, Layers, Pencil, Plus, Power, Search, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { provinces, provinceLabel } from "./geography";
import { isDemo, check, filter as filterRows, load, empty, status, types, typeLabel, type DirectoryData, type Dealer, type Save } from "./data";
import { Detail, DealerForm, GroupForm } from "./forms";
import { Importer } from "./importer";
import { download } from "./excel";

const tabs=[
  {key:"dealers",name:"Đại lý",icon:Users},
  {key:"groups",name:"Nhóm đại lý",icon:Layers}
] as const;
type Tab=typeof tabs[number]["key"];
type Modal={kind:"edit"|"view"|"import"|"toggle";id?:string};
export default function Directory({editable,admin}:{editable:boolean;admin:boolean}){
  const [data,setData]=useState<DirectoryData>();
  const [tab,setTab]=useState<Tab>("dealers");
  const [filter,setFilter]=useState(empty);
  const [page,setPage]=useState(1);
  const [modal,setModal]=useState<Modal>();
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [busy,setBusy]=useState(false);

  useEffect(()=>{
    let active=true;
    load().then(d=>{if(active)setData(d)}).catch(()=>{if(active)setError("Không tải được dữ liệu. Kiểm tra phiên đăng nhập và thử lại.")});
    return ()=>{active=false};
  },[]);
  if(!data)return <section className="panel" role="status">{error||"Đang tải đại lý…"} {error&&<Button onClick={()=>location.reload()}>Thử lại</Button>}</section>;

  function open(next?:Modal){if(next&&!editable&&next.kind!=="view")return;setError("");setNotice("");setModal(next)}
  function change(next:Partial<typeof empty>){setFilter({...filter,...next});setPage(1)}
  const save:Save=async task=>{
    if(busy)return;
    setBusy(true);setError("");
    try {
      const result=await task();
      setModal(undefined);setNotice(result);
      try {setData(await load());setPage(1);}
      catch {setError("Thay đổi đã lưu. Tải lại trang để cập nhật danh sách.");}
    }catch(e){setError(e instanceof Error?e.message:"Không lưu được dữ liệu.");}
    finally{setBusy(false);}
  };
  const dealers=tab==="dealers";
  const label=tabs.find(t=>t.key===tab)?.name.toLowerCase();
  const selected=data[tab].find(p=>p.id===modal?.id);

  const dealer=data.dealers.find(d=>d.id===modal?.id);
  const directory=data.groups.filter(g=>(g.code+" "+g.name).toLowerCase().includes(filter.q.toLowerCase().trim()));
  const rows=filterRows(data,filter);
  const pages=Math.max(1,Math.ceil(rows.length/10));
  const start=(page-1)*10;
  const active=data.dealers.filter(d=>d.is_active).length;
  function select(key:keyof typeof empty,title:string,options:string[][]){
    return <select aria-label={title} value={filter[key]} onChange={e=>change({[key]:e.target.value})}>
      <option value="">{title}</option>
      {options.map(([key,name])=><option key={key} value={key}>{name}</option>)}
    </select>;
  }
  function actions(id:string,active:boolean){
    return <div className="actions">
      {dealers&&<button title="Xem chi tiết" onClick={()=>open({kind:"view",id})}><Eye/></button>}
      {editable&&<>
      <button title="Chỉnh sửa" onClick={()=>open({kind:"edit",id})}><Pencil/></button>
      <button title={active?"Ngừng hoạt động":"Kích hoạt"} onClick={()=>open({kind:"toggle",id})}><Power/></button>
      </>}
    </div>;
  }

  function dealerRow(d:Dealer){
    const initials=d.name.split(" · ")[0].split(/\s+/).filter((_,i,words)=>i===0||i===words.length-1).map(x=>x[0]).join("").toUpperCase();
    return <tr key={d.id}>
      <td><button className="identity" onClick={()=>open({kind:"view",id:d.id})}>
        <span className={"initials "+d.dealer_type}>{initials}</span>
        <span><strong>{d.name}</strong><small>{d.code}{isDemo(d)&&<span className="demo-tag">Demo</span>}</small></span>
      </button></td>
      <td data-label="Loại">{typeLabel(d.dealer_type)}</td>
      <td data-label="Nhóm">{data?.groups.find(g=>g.id===d.dealer_group_id)?.name??"—"}</td>
      <td className="dealer-phone" data-label="Điện thoại">{d.phone||"—"}</td>
      <td data-label="Tỉnh thành">{d.province}</td>
      <td data-label="Phụ trách">{data?.reps.find(r=>r.id===d.sales_rep_id)?.full_name}</td>
      <td><span className={"flag "+(d.is_active?"on":"")}>{status(d.is_active)}</span></td>
      <td>{actions(d.id,d.is_active)}</td>
    </tr>;
  }
  return <div className="catalog dealers">
    <div className="catalog-head">
      <div><h1>Đại lý</h1><p className="summary">{data.dealers.length} đại lý · <b>{active} hoạt động</b> · {data.dealers.length-active} ngừng hoạt động</p></div>
      <div className="buttons">
        {dealers&&<>
          {editable&&<Button variant="outline" onClick={()=>open({kind:"import"})}><Upload/>Nhập Excel</Button>}
          <Button variant="outline" disabled={!rows.length} onClick={()=>download(data,rows).catch(()=>setError("Không xuất được tệp Excel."))}><Download/>Xuất Excel</Button>
        </>}
        {editable&&<Button className="primary" onClick={()=>open({kind:"edit"})}><Plus/>Thêm {label}</Button>}
      </div>
    </div>
    <nav className="catalog-tabs">{tabs.map(({key,name,icon:Icon})=>
      <button key={key} aria-pressed={tab===key} onClick={()=>{setTab(key);setFilter(empty);setPage(1);open()}}>
        <Icon size={17}/>{name}<span>{data[key].length}</span>
      </button>)}</nav>
    {notice&&<div className="notice" role="status">{notice}</div>}
    {!modal&&error&&<p role="alert">{error}</p>}
    <section className="panel records">
      <div className="filters">
        <label><Search size={17}/><input aria-label="Tìm kiếm" placeholder={dealers?"Tìm mã, tên, điện thoại, mã số thuế…":"Tìm mã hoặc tên…"} value={filter.q} onChange={e=>change({q:e.target.value})}/></label>

        {dealers&&<>
          {select("kind","Tất cả loại",types)}
          {select("group","Tất cả nhóm",[["none","Chưa phân nhóm"],...data.groups.map(g=>[g.id,g.name])])}
          {select("province","Tỉnh / thành phố",[...new Set([...provinces,...data.dealers.map(d=>d.province)])].map(v=>[v,provinceLabel(v)]))}
          {select("rep","Tất cả nhân viên",data.reps.map(r=>[r.id,r.full_name]))}
          {select("active","Tất cả trạng thái",[["true",status(true)],["false",status(false)]])}
        </>}
        {Object.values(filter).some(Boolean)&&<button className="clear-filter" title="Xóa bộ lọc" onClick={()=>change(empty)}><X size={18}/></button>}
      </div>
      <div className="overflow-x-auto">
        {dealers?<table><thead><tr>{["Đại lý / Mã","Loại","Nhóm","Điện thoại","Tỉnh thành","Phụ trách","Trạng thái","Thao tác"].map(k=><th key={k}>{k}</th>)}</tr></thead>
          <tbody>{rows.slice(start,start+10).map(dealerRow)}</tbody>
        </table>:<table>
          <thead><tr><th>Tên {label}</th><th>Mã</th><th>Mô tả</th><th>Đại lý</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
          <tbody>{directory.map(c=><tr key={c.id}>

            <td><button className="font-semibold" disabled={!editable} onClick={()=>open({kind:"edit",id:c.id})}>{c.name}</button></td>
            <td data-label="Mã">{c.code}</td><td data-label="Mô tả">{c.description||"—"}</td>
            <td data-label="Đại lý">{data.dealers.filter(d=>d.dealer_group_id===c.id).length}</td>
            <td><span className={"flag "+(c.is_active?"on":"")}>{c.is_active?"Hoạt động":"Tạm ngừng"}</span></td>
            <td>{actions(c.id,c.is_active)}</td>
          </tr>)}</tbody>
        </table>}
      </div>
      {!(dealers?rows:directory).length&&<p className="p-10 text-center text-slate-500">Không tìm thấy kết quả phù hợp.</p>}
      {dealers&&<footer>
        <span>{rows.length?start+1:0}–{Math.min(start+10,rows.length)} / {rows.length} đại lý</span>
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
        <Dialog.Content className="catalog product-dialog dealer-dialog" aria-describedby={undefined} onInteractOutside={e=>e.preventDefault()}>
          <div className="modal-top">
            <Dialog.Title>{modal.kind==="import"?"Nhập đại lý từ Excel":modal.kind==="toggle"||modal.kind==="view"?selected?.name:(selected?"Sửa ":"Thêm ")+label}</Dialog.Title>
            <Dialog.Close disabled={busy} aria-label="Đóng"><X size={20}/></Dialog.Close>
          </div>
          <fieldset disabled={busy} className="min-w-0">
            {modal.kind==="import"&&<Importer data={data} save={save}/>}
            {modal.kind==="view"&&dealer&&<>{admin&&<Access key={dealer.id} id={dealer.id}/>}<Detail item={dealer} data={data} edit={editable?()=>open({kind:"edit",id:dealer.id}):undefined}/></>}
            {modal.kind==="edit"&&(tab==="dealers"?<DealerForm item={dealer} data={data} save={save}/>:<GroupForm item={data[tab].find(row=>row.id===modal.id)} save={save}/>)}
            {modal.kind==="toggle"&&selected&&<>
              <p>{selected.is_active?"Ngừng hoạt động":"Kích hoạt lại"} {label} này?</p>
              <footer><Button className="primary" onClick={()=>save(async()=>{
                check((await createClient().from(dealers?"dealers":"dealer_groups").update({is_active:!selected.is_active}).eq("id",selected.id).select("id").single()).error);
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

type LinkState={enabled:boolean;active:boolean;email:string};
async function access(id:string,op:string,uid=""){
  const {data,error}=await createClient().rpc("dealer_access",{op,payload:{id,uid}});
  if(error)throw Error(error.code==="P0001"?error.message:"Không thể xác minh quyền hoặc UID.");
  return data as LinkState|null;
}
function Access({id}:{id:string}){
  const [account,setAccount]=useState<LinkState|null>();
  const [uid,setUid]=useState("");
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    let live=true;
    access(id,"status").then(r=>{if(live)setAccount(r)}).catch(e=>{if(live)setError(e.message)});
    return ()=>{live=false};
  },[id]);
  const op=account?account.enabled?"revoke":"activate":"link";
  const label=account?account.enabled?"Thu hồi quyền":"Kích hoạt":"Liên kết UID";
  return <section className="mb-4 rounded-xl border bg-blue-50 p-4">
    <strong>Cổng đại lý</strong>
    {account?<p>{account.email} · {!account.enabled?"Đã thu hồi":account.active?"Đang hoạt động":"Đại lý ngừng hoạt động"}</p>:
      account===null?<input className="my-2 w-full rounded border bg-white p-2" placeholder="UID Supabase Auth đã xác minh" value={uid} onChange={e=>setUid(e.target.value.trim())}/>:null}
    {account!==undefined&&<Button type="button" disabled={busy||(!account&&!uid)} onClick={async()=>{
      if(!confirm(label+" cho đại lý này?"))return;
      setBusy(true);setError("");
      try{setAccount(await access(id,op,uid));}catch(e){setError((e as Error).message);}finally{setBusy(false);}
    }}>{label}</Button>}
    {error&&<p role="alert">{error}</p>}
  </section>
}

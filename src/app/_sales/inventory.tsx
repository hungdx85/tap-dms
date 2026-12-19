"use client";

import { useEffect, useState } from "react";
import { Download, Plus, RefreshCw, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import type { Json } from "@/lib/supabase/database.types";
import { action, date, match, pages, stockQueries, statuses } from "./data";

const labels:Record<string,string>={opening_balance:"Đầu kỳ",receipt:"Nhập kho",issue:"Xuất kho",adjustment:"Điều chỉnh",posted:"Đã ghi sổ",...statuses};
async function readStock(){
  const db=createClient();
  const [warehouse,products,balances,reservations,docs,items,movements,orders]=await Promise.all([
    db.from("warehouses").select().single(),
    pages((a,b)=>db.from("products").select("id,sku,name,unit,is_active").order("sku").range(a,b)),
    ...stockQueries(db),
    pages((a,b)=>db.from("stock_documents").select().order("created_at",{ascending:false}).order("number",{ascending:false}).range(a,b)),
    pages((a,b)=>db.from("stock_document_items").select().order("id").range(a,b)),
    pages((a,b)=>db.from("stock_movements").select().order("created_at",{ascending:false}).order("id").range(a,b)),
    pages((a,b)=>db.from("sales_orders").select("id,number,dealer_name").order("id").range(a,b))
  ]);
  if(!warehouse.data)throw Error("Không tìm thấy kho.");
  const queue=reservations.filter(r=>r.backorder_quantity>0);
  const stock=products.map(p=>{
    const b=balances.find(row=>row.product_id===p.id);
    return {...p,physical:b?.on_hand_quantity??0,held:b?.reserved_quantity??0,free:b?.available_quantity??0,
      waiting:queue.filter(r=>r.product_id===p.id).reduce((sum,r)=>sum+r.backorder_quantity,0)};
  });
  return {warehouse:warehouse.data,stock,queue,docs,items,movements,orders};
}
type Snapshot=Awaited<ReturnType<typeof readStock>>;
type Line={product_id:string;quantity:number;reason:string};
const blank=()=>({product_id:"",quantity:1,reason:""});
const headings=["Sản phẩm","Thực tồn","Đã giữ","Khả dụng","Chờ hàng"];
async function excel(rows:Snapshot["stock"]){
  const {default:write}=await import("write-excel-file/browser");
  const safe=(s:string)=>/^\s*['=+@-]/.test(s)?"'"+s:s;
  await write([["SKU","ĐVT",...headings],...rows.map(p=>[safe(p.sku),safe(p.unit),safe(p.name),p.physical,p.held,p.free,p.waiting])],
    {columns:[18,10,48,15,15,15,15].map(width=>({width}))}).toFile("TAP-ton-kho.xlsx");
}
export default function Inventory({manage}:{manage:boolean}){
  const [data,setData]=useState<Snapshot>();
  const [tab,setTab]=useState("stock");
  const [id,setId]=useState("");
  const [search,setSearch]=useState("");
  const [filter,setFilter]=useState("");
  const [page,setPage]=useState(0);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [lines,setLines]=useState<Line[]>([blank()]);
  useEffect(()=>{
    let live=true;
    readStock().then(d=>{if(live)setData(d)}).catch(()=>{if(live)setError("Không tải được kho. Hãy tải lại trang.")});
    return ()=>{live=false};
  },[]);
  if(!data)return <section className="panel">{error||"Đang đối chiếu kho…"}</section>;
  const {stock,docs,items,queue,movements,orders,warehouse}=data;
  const selected=stock.find(p=>p.id===id);
  const doc=docs.find(d=>d.id===id);
  const form=tab==="receipt"||tab==="adjustment";
  const adjust=tab==="adjustment";
  const rows=stock.filter(p=>match(search,p.sku,p.name)&&(!filter||
    (filter==="low"?p.free>0&&p.free<=3:filter==="zero"?p.free===0:filter==="active"?p.is_active:p.waiting>0)));
  const sum=(key:"physical"|"held"|"free"|"waiting")=>stock.reduce((n,p)=>n+p[key],0);
  function open(next:string,selected=""){
    setTab(next);setId(selected);setSearch("");setFilter("");setPage(0);setError("");setLines([blank()]);
  }
  async function run(op:string,payload:Json){
    if(busy)return;
    setBusy(true);setError("");
    try{
      const result=await action("stock."+op,payload);
      const snapshot=await readStock().catch(()=>null);
      if(!snapshot){window.location.reload();return;}
      setData(snapshot);open("docs",String(result));
    }catch(e){setError(e instanceof Error?e.message:"Không thể ghi phiếu.");}
    finally{setBusy(false);}
  }
  function patch(i:number,update:Partial<Line>){
    setLines(lines.map((r,k)=>k===i?{...r,...update}:r));
  }
  const tabs=manage?[["stock","Tồn kho"],["docs","Phiếu kho"],["queue","Chờ hàng"],["ledger","Sổ kho"]]:[["stock","Tồn kho"],["queue","Đơn của tôi chờ hàng"]];
  const list=docs.filter(d=>(!filter||[d.status,d.document_type].includes(filter))&&match(search,d.number,d.notes??""));
  return <div className="catalog sales">
    <div className="sales-bar">
      <div><h1>Kho hàng</h1><small>{warehouse.code} · {warehouse.name} · {warehouse.address}</small></div>
      <div className="buttons">
        {(id||form)?<Button disabled={busy} variant="outline" onClick={()=>open(form?"docs":tab)}>Quay lại</Button>:<>
          <Button variant="outline" title="Tải lại" onClick={()=>location.reload()}><RefreshCw/></Button>
          <Button variant="outline" onClick={()=>excel(rows).catch(()=>setError("Không xuất được Excel."))}><Download/>Xuất Excel</Button>
          {manage&&<><Button variant="outline" onClick={()=>open("adjustment")}><SlidersHorizontal/>Điều chỉnh</Button>
          <Button className="primary" onClick={()=>open("receipt")}><Plus/>Nhập kho</Button></>}
        </>}
      </div>
    </div>
    <div className="metrics mt-5">{[["Thực tồn",sum("physical")],["Đã giữ",sum("held")],["Khả dụng",sum("free")],[manage?"Chờ hàng":"Tôi chờ hàng",sum("waiting")]].map(([label,n])=>
      <div key={label} className="panel metric"><div>{label}</div><strong>{n}</strong></div>)}</div>
    {error&&<p role="alert">{error}</p>}
    <fieldset disabled={busy}>
    {!form&&!id&&<nav className="catalog-tabs flex-wrap">{tabs.map(([key,title])=><button key={key} aria-pressed={tab===key} onClick={()=>open(key)}>{title}</button>)}</nav>}
    {form&&<form className="panel paper" onSubmit={e=>{
      e.preventDefault();
      const notes=String(new FormData(e.currentTarget).get("notes"));
      if(lines.some(l=>!l.quantity||adjust&&!l.reason.trim())||new Set(lines.map(l=>l.product_id)).size!==lines.length)
        return setError("Không lặp sản phẩm, không nhập số lượng 0 và cần lý do điều chỉnh.");
      void run("create",{type:tab,lines,notes});
    }}>
      <h2>{adjust?"Điều chỉnh tồn kho":"Tạo phiếu nhập"}</h2>
      <p>{adjust?"Nhập số âm để giảm, số dương để tăng. Không được giảm vào phần hàng đã giữ.":"Hàng vừa nhập được phân bổ tự động cho các đơn chờ theo thứ tự xác nhận."}</p>
      {lines.map((l,i)=><div className="fields" key={i}>
        <label>Sản phẩm<select required value={l.product_id} onChange={e=>patch(i,{product_id:e.target.value})}>
          <option value="">Chọn sản phẩm</option>{stock.map(p=><option key={p.id} value={p.id}>{p.sku} · {p.name} · Có {p.free}</option>)}</select></label>
        <label>Số lượng<input required type="number" value={l.quantity||""} min={adjust?-2147483647:1} max={2147483647} onChange={e=>patch(i,{quantity:+e.target.value})}/></label>
        {adjust&&<label>Lý do<input required value={l.reason} onChange={e=>patch(i,{reason:e.target.value})}/></label>}
        {lines.length>1&&<button type="button" onClick={()=>setLines(lines.filter((_,k)=>k!==i))}>Bỏ dòng</button>}
      </div>)}
      <button type="button" disabled={lines.length>=100} onClick={()=>setLines([...lines,blank()])}>+ Thêm dòng</button>
      <label className="my-5 block">Ghi chú<textarea name="notes"/></label>
      <Button className="primary">Lưu phiếu nháp</Button>
    </form>}
    {doc&&<section className="panel paper"><h2>{labels[doc.document_type]} · {doc.number}</h2>
      <p>{date(doc.document_date)} · {labels[doc.status]} · {doc.notes}</p>
      {items.filter(l=>l.document_id===doc.id).map(l=><div className="sales-bar border-b py-3" key={l.id}>
        <span>{l.sku} · {l.name}<small>{l.reason}</small></span><b>{l.quantity} {l.unit}</b></div>)}
      {doc.status==="draft"&&<div className="buttons mt-5">
        <Button variant="outline" onClick={()=>confirm("Hủy phiếu nháp?")&&run("cancel",{id})}>Hủy phiếu</Button>
        <Button className="primary" onClick={()=>confirm("Ghi sổ kho? Phiếu đã ghi không thể sửa hoặc hủy.")&&run("post",{id})}>Ghi sổ</Button>
      </div>}
    </section>}
    {selected&&<section className="panel paper"><h2>{selected.name}</h2>
      <p>{selected.sku} · {selected.unit} · Thực tồn {selected.physical} · Đã giữ {selected.held} · Khả dụng {selected.free} · Chờ {selected.waiting}</p></section>}
    {tab==="stock"&&!id&&<section className="panel records">
      <div className="filters"><input aria-label="Tìm sản phẩm" value={search} onChange={e=>{setSearch(e.target.value);setPage(0)}} placeholder="Tìm SKU hoặc tên sản phẩm…"/>
        <select aria-label="Lọc tồn" value={filter} onChange={e=>{setFilter(e.target.value);setPage(0)}}>
          <option value="">Tất cả sản phẩm</option><option value="active">Đang kinh doanh</option><option value="low">Sắp hết (1–3)</option><option value="zero">Hết hàng</option><option value="waiting">Chờ hàng</option></select></div>
      <div className="overflow-x-auto"><table><thead><tr>{headings.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>
        {rows.slice(page*10,page*10+10).map(p=><tr key={p.id}>
          <td><button onClick={()=>open("stock",p.id)}>{p.name}</button><small>{p.sku} · {p.unit}{!p.is_active&&" · Ngừng kinh doanh"}</small></td>
          <td data-label="Thực tồn">{p.physical}</td><td data-label="Đã giữ">{p.held}</td>
          <td data-label="Khả dụng"><span className={"stage "+(p.free===0?"cancelled":p.free<=3?"pending":"active")}>{p.free}{p.free===0?" · Hết":p.free<=3?" · Sắp hết":""}</span></td>
          <td data-label="Chờ hàng">{p.waiting}</td></tr>)}
      </tbody></table></div>
      <footer>{rows.length} sản phẩm<div className="buttons"><button disabled={!page} onClick={()=>setPage(page-1)}>Trước</button>{page+1} / {Math.max(1,Math.ceil(rows.length/10))}<button disabled={(page+1)*10>=rows.length} onClick={()=>setPage(page+1)}>Sau</button></div></footer>
    </section>}
    {tab==="docs"&&!doc&&<section className="panel"><div className="filters"><input placeholder="Tìm số phiếu, ghi chú…" aria-label="Tìm phiếu" value={search} onChange={e=>setSearch(e.target.value)}/>
      <select aria-label="Loại phiếu" value={filter} onChange={e=>setFilter(e.target.value)}><option value="">Tất cả phiếu</option>
      {["receipt","issue","adjustment","opening_balance","draft","posted","cancelled"].map(k=><option key={k} value={k}>{labels[k]}</option>)}</select></div>
      {!list.length&&<p>Không có phiếu.</p>}
      {list.map(d=><div className="sales-bar border-b py-4" key={d.id}><button onClick={()=>open("docs",d.id)}>{d.number}</button>
        <span>{labels[d.document_type]} · {date(d.document_date)}</span><span className="stage">{labels[d.status]}</span></div>)}</section>}
    {tab==="queue"&&<section className="panel"><h2>Chờ hàng · Theo thứ tự xác nhận</h2>
      {!queue.length&&<p>Không có đơn đang chờ hàng.</p>}
      {queue.map(r=>{
        const order=orders.find(o=>o.id===r.sales_order_id);
        return <div className="sales-bar border-b py-4" key={r.id}><div><b>{order?.number} · {order?.dealer_name}</b>
          <small>{stock.find(p=>p.id===r.product_id)?.name} · {new Date(r.confirmed_at).toLocaleString("vi-VN",{timeZone:"Asia/Ho_Chi_Minh"})}</small></div>
          <span>Đã giữ {r.allocated_quantity}/{r.requested_quantity} · <b className="text-amber-700">Chờ {r.backorder_quantity}</b></span></div>;
      })}</section>}
    {manage&&(tab==="ledger"||selected)&&<section className="panel mt-4"><h2>Lịch sử biến động</h2>
      {!movements.some(m=>!id||m.product_id===id)&&<p>Chưa có phát sinh.</p>}
      {movements.filter(m=>!id||m.product_id===id).map(m=><div key={m.id} className="sales-bar border-b py-3">
        <div><button onClick={()=>open("docs",m.document_id)}>{docs.find(d=>d.id===m.document_id)?.number}</button> · {stock.find(p=>p.id===m.product_id)?.name}
        <small>{new Date(m.created_at).toLocaleString("vi-VN",{timeZone:"Asia/Ho_Chi_Minh"})}</small></div>
        <span><b className={m.quantity_change>0?"text-emerald-700":"text-red-700"}>{m.quantity_change>0?"+":""}{m.quantity_change}</b> · Tồn {m.resulting_balance}</span></div>)}
    </section>}
    </fieldset>
  </div>;
}

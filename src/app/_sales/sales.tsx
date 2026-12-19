"use client";

import { useState } from "react";
import { roles, type Account } from "@/lib/preview";
import { reloadPanel } from "@/lib/supabase/client";
import Link from "next/link";
import { ArrowLeft, Download, Plus, RefreshCw, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { action, approval, lines, readiness, date, listState, match, money, scopes, state, statuses, type Data, type Run } from "./data";
import { Badge } from "./common";
import { download } from "./excel";
import { PriceImport, Prices, Simulator } from "./prices";
import { Detail, Reviews } from "./detail";
import { Editor } from "./editor";

type View="list"|"form"|"view"|"lookup"|"reviews"|"import";
export default function Sales({initial,route,account}:{initial:Data;route:"bang-gia"|"bao-gia"|"don-hang";account:Account}){
  const manager=account.role!=="sales";
  const [data,setData]=useState<Data|undefined>(initial);
  const [view,setView]=useState<View>("list");
  const [selected,setSelected]=useState("");
  const [query,setQuery]=useState("");
  const [filter,setFilter]=useState("");
  const [page,setPage]=useState(1);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [busy,setBusy]=useState(false);
  if(!data)return <div className="panel">{error||"Đang tải dữ liệu…"} {error&&<Button onClick={()=>location.reload()}>Thử lại</Button>}</div>;
  const pricing=route==="bang-gia";
  const quote=route==="bao-gia";
  const title=pricing?"Bảng giá":quote?"Báo giá":"Đơn hàng";
  const docs=quote?data.quotes:data.orders;
  const item=docs.find(d=>d.id===selected);
  const list=data.lists.find(l=>l.id===selected);
  function open(next:View,id=""){
    setError("");setNotice("");setSelected(id);setView(next);window.scrollTo(0,0);
  }
  const run:Run=async(op,payload,message)=>{
    if(busy)return;
    setBusy(true);setError("");setNotice("");
    try{
      const id=await action(op,payload);
      const updated=await reloadPanel(route).catch(()=>null);
      if(!updated){setData(undefined);setError("Đã lưu thay đổi. Vui lòng tải lại trang để xem kết quả.");return;}
      setData(updated);
      if(op==="convert"){
        const number=updated.orders.find(o=>o.id===id)?.number;
        open("list");setNotice(message+" "+number);
      }else if(view!=="reviews"){
        open(pricing?"list":"view",String(id));setNotice(message);
      }else setNotice(message);
      setQuery("");setPage(1);setFilter("");
    }catch(e){setError(e instanceof Error?e.message:"Không thể hoàn tất thao tác. Vui lòng thử lại.");}
    finally{setBusy(false);}
  };
  const props={data,manager,run,uid:account.id};
  const target=(id:string|null,g:string|null)=>data.dealers.find(d=>d.id===id)?.name??data.groups.find(x=>x.id===g)?.name??"Tất cả đại lý";
  const lists=data.lists.filter(l=>(!filter||l.scope_type===filter||listState(l)===filter)&&match(query,l.name,l.code,target(l.dealer_id,l.dealer_group_id)));
  const documents=docs.filter(d=>(!filter||state(d)===filter)&&match(query,d.number,d.dealer_name,d.contact));
  const count=pricing?lists.length:documents.length;
  const start=(page-1)*10;
  const options=pricing?["standard","dealer_group","dealer","active","inactive","expired","future"]:
    quote?["draft","sent","accepted","rejected","expired","converted","cancelled"]:["pending_sales","rejected","draft","pending_price_approval","confirmed","processing","shipping","completed","cancelled"];
  const pending=data.approvals.filter(a=>a.status==="pending").length;
  return <div className={"catalog sales "+(view==="view"?"printing":"")}>
    <div className="sales-bar internal">
      <div><h1>{title}</h1><small>{roles[account.role]} · {pricing?"Giá trước VAT":quote?"Báo giá cho đại lý":"Đơn bán sỉ"}</small></div>
      <div className="buttons">
        {view!=="list"?<Button variant="outline" onClick={()=>open("list")}><ArrowLeft/>Danh sách</Button>:<>
          <Button variant="outline" title="Tải lại" onClick={()=>location.reload()}><RefreshCw/></Button>
          {pricing&&<>
            {manager&&<Button variant="outline" onClick={()=>open("import")}><Upload/>Nhập Excel</Button>}
            <Button variant="outline" disabled={!lists.length} onClick={()=>download(data,lists).catch(()=>setError("Không xuất được bảng giá."))}><Download/>Xuất Excel</Button>
          </>}
          {!pricing&&!quote&&<Link href="/bao-gia">Từ báo giá</Link>}
          {(!pricing||manager)&&<Button className="primary" onClick={()=>open("form")}><Plus/>{pricing?"Tạo bảng giá":quote?"Lập báo giá":"Tạo đơn hàng"}</Button>}
        </>}
      </div>
    </div>
    {pricing&&<nav className="catalog-tabs">
      <button aria-pressed={view==="list"} onClick={()=>open("list")}>Bảng giá</button>
      <button aria-pressed={view==="lookup"} onClick={()=>open("lookup")}>Tra cứu</button>
      {manager&&<button aria-pressed={view==="reviews"} onClick={()=>open("reviews")}>Duyệt giá ({pending})</button>}
    </nav>}
    {notice&&<div className="notice internal" role="status">{notice} {notice.includes("chuyển sang")&&<Link href="/don-hang">Mở đơn hàng</Link>}</div>}
    {busy&&<p role="status">Đang xử lý…</p>}
    <fieldset disabled={busy}>
      {view==="list"&&<>
        <div className="metrics5">
          {(pricing?[["Bảng giá",data.lists.length],["Hiệu lực",data.lists.filter(l=>listState(l)==="active").length],["Mức giá",data.tiers.length]]:
          [[title,docs.length],["Bản nháp",docs.filter(d=>state(d)==="draft").length],[quote?"Đã chấp nhận":"Đã xác nhận",docs.filter(d=>state(d)===(quote?"accepted":"confirmed")).length]])
            .map(([name,value])=><div className="panel" key={name}>{name}<strong>{value}</strong></div>)}
        </div>
        {!quote&&!pricing&&<Button variant="outline" className="mb-3" onClick={()=>{setFilter(filter==="pending_sales"?"":"pending_sales");setQuery("");setPage(1)}}>
          {filter==="pending_sales"?"Xem tất cả":"Đơn trực tuyến chờ xác nhận · "+docs.filter(d=>d.status==="pending_sales").length}
        </Button>}
        <section className="panel records">
          <div className="filters">
            <input aria-label="Tìm kiếm" placeholder={pricing?"Tìm theo mã, tên bảng giá hoặc đối tượng…":"Tìm theo số chứng từ, đại lý hoặc người liên hệ…"} value={query} onChange={e=>{setQuery(e.target.value);setPage(1)}}/>
            <select aria-label="Bộ lọc" value={filter} onChange={e=>{setFilter(e.target.value);setPage(1)}}>
              <option value="">Tất cả</option>{options.map(k=><option value={k} key={k}>{scopes[k]??statuses[k]}</option>)}
            </select>
          </div>
          <div className="overflow-x-auto"><table><thead><tr>
            {(pricing?["Tên bảng / Mã","Phạm vi","Đối tượng","Hiệu lực","Trạng thái",""]:["Số / Ngày","Đại lý","Tổng tiền gồm VAT","Duyệt giá","Trạng thái",""]).map(t=><th key={t}>{t}</th>)}
          </tr></thead><tbody>
            {pricing?lists.slice(start,start+10).map(l=><tr key={l.id}>
              <td><button onClick={()=>open("form",l.id)}>{l.name}</button><small>{l.code}</small></td>
              <td data-label="Phạm vi">{scopes[l.scope_type]}</td><td data-label="Đối tượng">{target(l.dealer_id,l.dealer_group_id)}</td>
              <td data-label="Hiệu lực">{date(l.valid_from)} – {l.valid_until?date(l.valid_until):"Không giới hạn"}</td>
              <td><Badge value={listState(l)}/></td><td><button onClick={()=>open("form",l.id)}>{manager?"Xem / sửa":"Chi tiết"}</button></td>
            </tr>):documents.slice(start,start+10).map(d=>{
              const requests=lines(data,d).map(i=>approval(data,i)).filter(a=>a!==undefined);
              return <tr key={d.id}>
                <td><button onClick={()=>open("view",d.id)}>{d.number}</button><small>{date(d.document_date)}</small>
                {"order_source" in d&&<small>{d.submitted_at?"Trực tuyến · "+new Date(d.submitted_at).toLocaleTimeString("vi-VN"):"Nội bộ"} · {data.profiles.find(p=>p.id===d.sales_rep_id)?.full_name}</small>}</td>
                <td data-label="Đại lý">{d.dealer_name}</td>
                <td data-label="Tổng tiền gồm VAT"><strong>{money(d.grand_total)}</strong></td>
                <td data-label="Duyệt giá">{requests.length?<Badge value={requests.find(a=>a.status!=="approved")?.status??"approved"}/>:"—"}</td>
                <td><Badge value={state(d)}/>{!quote&&<small>{readiness(data,d.id)}</small>}</td><td><button onClick={()=>open("view",d.id)}>Chi tiết</button></td>
              </tr>;
            })}
          </tbody></table></div>
          {!count&&<p className="p-6 text-center">Không tìm thấy kết quả phù hợp.</p>}
          <footer>{count} kết quả<div className="buttons">
            <button disabled={page===1} onClick={()=>setPage(page-1)}>Trang trước</button>{page} / {Math.max(1,Math.ceil(count/10))}
            <button disabled={start+10>=count} onClick={()=>setPage(page+1)}>Trang sau</button>
          </div></footer>
        </section>
      </>}
      {view==="form"&&(pricing?<Prices {...props} item={list}/>:<Editor {...props} quote={quote} item={item}/>)}
      {view==="view"&&item&&<Detail {...props} item={item} edit={()=>open("form",item.id)}/>}
      {view==="lookup"&&<Simulator {...props}/>}
      {view==="reviews"&&manager&&<Reviews {...props}/>}
      {view==="import"&&manager&&<PriceImport {...props}/>}
    </fieldset>
    {error&&<p role="alert">{error}</p>}
  </div>;
}

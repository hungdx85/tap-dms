"use client";

import Link from "./navigation-link";
import { useEffect, useState } from "react";
import { Boxes, CircleCheckBig, ClipboardList, RefreshCw, ShoppingCart } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { date, money, statuses, today } from "@/lib/sales-format";
import { provinceLabel } from "@/app/dai-ly/geography";

type Row={label:string;value:number;dealers?:number};
export type Summary={
  online:number; confirmed:number; completed:number; orders:number; quotes:number; pending:number;
  products:number; dealers:number; available:number; waiting:number;
  trend:Row[]|null; top:Row[]|null; statuses:Row[]|null; categories:Row[]|null;
  clients:Row[]|null; cities:Row[]|null; low:Row[]|null;
};
function Chart({title,rows,currency=false,color="#316bff"}:{title:string;rows:Row[]|null;currency?:boolean;color?:string}){
  const max=Math.max(1,...(rows??[]).map(r=>r.value));
  return <section className="panel">
    <div className="panel-heading"><h2>{title}</h2>{currency&&<span>Trước VAT</span>}</div>
    {!rows?.length&&<p className="my-6 text-sm text-slate-500">Chưa có dữ liệu trong kỳ.</p>}
    <div className="max-h-72 overflow-y-auto">
      {rows?.map((r,i)=><div key={i} className="mt-4">
        <div className="flex flex-wrap justify-between gap-2 text-sm"><span className="min-w-0 break-words">{r.label}</span>
          <b>{currency?money(r.value):r.value.toLocaleString("vi-VN")}</b></div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full" style={{width:100*r.value/max+"%",background:color}}/>
        </div>
      </div>)}
    </div>
  </section>;
}

export function Dashboard({personal,initial}:{personal:boolean;initial?:Summary}){
  const [days,setDays]=useState(30);
  const [version,setVersion]=useState(0);
  return <>
    <div className="dashboard-title">
      <div><h1>{personal?"Tổng quan của tôi":"Tổng quan kinh doanh"}</h1>
        <p className="mt-1 text-sm text-slate-500">Theo ngày lập đơn hàng · {date(today(1-days))} – {date(today())}</p></div>
      <div className="flex gap-2">
        <select aria-label="Kỳ báo cáo" className="rounded-lg border bg-white px-3 py-2 text-sm" value={days} onChange={e=>{setDays(+e.target.value);setVersion(v=>v+1)}}>
          {[7,30,90,365].map(n=><option value={n} key={n}>{n} ngày gần nhất</option>)}
        </select>
        <button className="rounded-lg border bg-white p-2" title="Tải lại" onClick={()=>setVersion(v=>v+1)}><RefreshCw size={16}/></button>
      </div>
    </div>
    <SummaryView initial={version===0?initial:undefined} key={days+"-"+version} days={days} personal={personal}/>
  </>;
}
function SummaryView({days,personal,initial}:{initial?:Summary;days:number;personal:boolean}){
  const [result,setResult]=useState<Summary|null|undefined>(initial);
  useEffect(()=>{
    let live=true;
    async function refresh(){
      try{
        const {data,error}=await createClient().rpc("business_summary",{date_from:today(1-days),date_to:today()});
        if(live)setResult(error?null:data as Summary);
      }catch{if(live)setResult(null);}
    }
    if(!initial)void refresh();
    const timer=setInterval(()=>{if(!document.hidden)void refresh()},60000);
    return ()=>{live=false;clearInterval(timer)};
  },[days,initial]);
  if(!result)return <section className="panel" role="status">{result===null?"Không thể tải dữ liệu tổng quan. Vui lòng thử lại.":"Đang tổng hợp dữ liệu…"}</section>;
  return <Business data={result} personal={personal}/>;
}

export function Business({data:d,personal}:{data:Summary;personal:boolean}){
  const cards=[
    {label:"Đã xác nhận",n:money(d.confirmed),icon:ShoppingCart,note:"Gồm cả đơn đã hoàn tất"},
    {label:"Đã hoàn tất",n:money(d.completed),icon:CircleCheckBig,note:"Đã giao hàng"},
    {label:"Đơn hàng",n:d.orders,icon:ClipboardList,note:d.quotes+" báo giá trong kỳ"},
    {label:"Khả dụng",n:d.available,icon:Boxes,note:d.waiting+" sản phẩm chờ hàng"}
  ];
  return <>
    <div className="metrics">{cards.map(({label,n,icon:Icon,note},i)=>
      <section key={label} className={"panel metric tone"+i}><div><span className="tile"><Icon size={18}/></span>{label}</div>
        <strong style={{fontSize:"clamp(16px,1.55vw,26px)",overflowWrap:"anywhere"}}>{n}</strong><small>{note}</small></section>)}</div>
    <div className="mb-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
      <span>Giá trị chưa bao gồm VAT · Không tính đơn đã hủy</span>
      <Link href="/don-hang" className="font-semibold text-blue-700">{d.online} đơn trực tuyến chờ xác nhận</Link>
      <Link href="/bang-gia" className="font-semibold text-blue-700">{d.pending} yêu cầu chờ duyệt</Link>
      {!personal&&<><Link href="/dai-ly">{d.dealers} đại lý đang hoạt động</Link><Link href="/san-pham">{d.products} sản phẩm</Link></>}
      <Link href="/kho-hang">{d.low?.length??0} sản phẩm sắp hết hoặc đã hết hàng</Link>
    </div>
    <div className="reports">
      <Chart title="Giá trị đơn đã xác nhận theo ngày" rows={d.trend?.map(r=>({...r,label:date(r.label)}))??null} currency/>
      <Chart title="Đơn hàng theo trạng thái" rows={d.statuses?.map(r=>({...r,label:statuses[r.label]??r.label}))??null} color="#12a88e"/>
      <Chart title="Đại lý theo giá trị đơn hàng" rows={d.clients} currency/>
      <Chart title="Sản phẩm bán chạy theo số lượng" rows={d.top} color="#12a88e"/>
      <Chart title="Giá trị đơn hàng theo danh mục" rows={d.categories} currency/>
      <Chart title="Tồn kho khả dụng thấp (0–3 đơn vị)" rows={d.low} color="#e19b2d"/>
      <Chart title="Phân bố theo tỉnh, thành phố" currency rows={d.cities?.map(r=>({...r,label:provinceLabel(r.label)+(personal?"":" · "+r.dealers+" đại lý")}))??null}/>
      <section className="panel">
        <h2>Phạm vi số liệu</h2>
        <p className="mt-3 text-sm leading-6 text-slate-600">{personal?"Bạn đang xem báo giá, đơn hàng và yêu cầu duyệt giá do mình tạo.":"Bạn đang xem số liệu của tất cả nhân viên."} Giá trị đơn đã xác nhận bao gồm cả đơn đang xử lý, đang giao và đã hoàn tất. Tồn kho, danh mục và yêu cầu chờ duyệt được tính tại thời điểm xem.</p>
        <Link href="/don-hang" className="mt-4 inline-block font-semibold text-blue-700">Xem đơn hàng →</Link>
      </section>
    </div>
  </>;
}

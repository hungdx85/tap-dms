"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowRight, ArrowUpRight, CalendarDays, ChevronDown, Coins, Database, Laptop, Monitor, Package, Printer, ShoppingCart, Store } from "lucide-react";
import { Badge } from "@/components/ui/badge";

// Synthetic snapshot, daily sales in millions of VND.
const daily = [72,103,88,138,95,124,153,110,128,92,149,168,127,174,121,145,104,173,197,155,201,145,192,138,210,186,241,218];
const dates = daily.map((_, i) => {
  const date = new Date(Date.UTC(2026, 10, 22 + i));
  return [date.getUTCDate(), date.getUTCMonth() + 1]
    .map(value => String(value).padStart(2, "0")).join("/");
});
const statuses = ["Hoàn thành","Đang giao","Chờ xử lý","Đã hủy"];
const orders = [
  ["DH-1286","Tin học An Phú",32800000,1],
  ["DH-1285","Minh Khang Computer",18600000,2],
  ["DH-1284","Điện máy Sao Việt",54750000,0],
  ["DH-1283","Công nghệ Nam Long",26990000,1],
  ["DH-1282","Việt Thành PC",41200000,0],
] as const;
const products = [
  {name:"Dell Inspiron 15 3530",icon:Laptop,qty:86},
  {name:"LG UltraGear 24GN60R",icon:Monitor,qty:72},
  {name:"HP ProBook 440 G10",icon:Laptop,qty:61},
  {name:"Canon LBP 2900",icon:Printer,qty:48},
];
const amount = (n:number)=> n.toLocaleString("vi-VN");
const money = (n:number)=>n.toLocaleString("vi-VN",{style:"currency",currency:"VND"});
const sum = (a:number[])=>a.reduce((s,x)=>s+x,0);
function points(values:number[],width:number,height:number,max:number) {
  return values.map((v,i)=>[i*width/(values.length-1), height-v*height/max]);
}

function Trend({days}:{days:number}) {
  const [hover,setHover]=useState<number|null>(null);
  const current=daily.slice(-days), previous=daily.slice(-days*2,-days);
  const coords=points(current,600,200,300);
  const labels=dates.slice(-days);
  return <section className="panel">
    <div className="panel-heading"><h2>Xu hướng doanh số</h2><span>Triệu đồng</span></div>
    <div className="legend"><span><i/>Kỳ này</span><span><i/>Kỳ trước</span></div>
    <div className="plot" onMouseLeave={()=>setHover(null)}>
      {[300,225,150,75,0].map((n,i)=><div key={n} className="gridline" style={{top:i*25+"%"}}><span>{n}</span></div>)}
      <svg viewBox="0 0 600 200" preserveAspectRatio="none" aria-hidden>
        <defs><linearGradient id="area" x2="0" y2="1"><stop stopColor="#407dff" stopOpacity=".23"/><stop offset="1" stopColor="#407dff" stopOpacity=".01"/></linearGradient></defs>
        <polygon points={`0,200 ${coords.join(" ")} 600,200`} fill="url(#area)"/>
        <polyline points={points(previous,600,200,300).join(" ")} stroke="#9fb1cd" strokeDasharray="6 6" strokeWidth="2" fill="none"/>
        <polyline points={coords.join(" ")} stroke="#316bff" strokeWidth="3" strokeLinejoin="round" fill="none"/>
      </svg>
      {coords.map(([x,y],i)=><button type="button" key={i} className="dot" style={{left:x/6+"%",top:y/2+"%"}} aria-label={labels[i]+": "+current[i]+" triệu đồng"} onFocus={()=>setHover(i)} onBlur={()=>setHover(null)} onMouseEnter={()=>setHover(i)} onClick={()=>setHover(i)}>
        {hover===i && <span className={i===0?"first":i===days-1?"last":""}>{labels[i]} · {current[i]} tr / {previous[i]} tr</span>}
      </button>)}
      {labels.map((label,i)=>(days===7||i%3===0&&i<days-2||i===days-1)&&<small key={label} style={{left:coords[i][0]/6+"%"}}>{label}</small>)}
    </div>
  </section>;
}

export function Dashboard() {
  const [days,setDays]=useState(7);
  const current=daily.slice(-days),previous=daily.slice(-days*2,-days);
  const counts=days===7?[84,24,15,5]:[163,43,29,9];
  const total=sum(counts);
  const metrics=[
    {label:"Doanh số",value:amount(sum(current))+" tr ₫",icon:Coins,change:(sum(current)/sum(previous)-1)*100,line:current},
    {label:"Đơn hàng",value:amount(total),icon:ShoppingCart,change:days===7?12.3:8.4,line:[4,8,7,11,9,13,15]},
    {label:"Đại lý",value:"86",icon:Store,change:4.9,line:[4,5,8,7,11,10,14]},
    {label:"Sản phẩm",value:"1.248",icon:Package,change:-2.1,line:[14,10,12,8,9,6,7]},
  ];
  const arc=(n:number)=>sum(counts.slice(0,n))/total*100+"%";
  return <>
    <div className="dashboard-title">
      <div className="flex flex-wrap items-center gap-3"><h1>Tổng quan</h1><Badge className="h-6 bg-blue-50 px-2.5 text-blue-700"><Database/>Dữ liệu mẫu</Badge></div>
      <label className="period"><CalendarDays size={16}/>{dates.at(-days)} – 19/12/2026<ChevronDown size={15}/>
        <select aria-label="Kỳ báo cáo" value={days} onChange={e=>setDays(Number(e.target.value))}><option value="7">7 ngày</option><option value="14">14 ngày</option></select>
      </label>
    </div>
    <div className="metrics">
      {metrics.map(({label,value,icon:Icon,change,line},i)=>{
        const Arrow=change>0?ArrowUpRight:ArrowDownRight;
        return <section key={label} className={"panel metric tone"+i}>
          <div><span className="tile"><Icon size={19}/></span>{label}</div>
          <strong>{value}</strong>
          <div><b className={change>0?"up":"down"}><Arrow size={14}/>{amount(Math.abs(+change.toFixed(1)))}%</b><small>so với kỳ trước</small></div>
          <svg className="spark" viewBox="0 0 80 34" aria-hidden><polyline points={points(line,80,34,Math.max(...line)).join(" ")} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round"/></svg>
        </section>;
      })}
    </div>
    <div className="reports">
      <Trend days={days} key={days}/>
      <section className="panel">
        <h2>Trạng thái đơn hàng</h2>
        <div className="ring-chart" style={{background:`conic-gradient(#316bff 0 ${arc(1)},#12b8a0 ${arc(1)} ${arc(2)},#ffb546 ${arc(2)} ${arc(3)},#f16b80 ${arc(3)} 100%)`}}>
          <div><strong>{total}</strong>Đơn hàng</div>
        </div>
        <div className="statuses">{statuses.map((s,i)=><div key={s}><i className={"state"+i}/>{s}<b>{counts[i]}</b></div>)}</div>
      </section>
      <section className="panel orders">
        <div className="panel-heading"><h2>Đơn hàng gần đây</h2><Link href="/don-hang">Xem tất cả <ArrowRight size={14}/></Link></div>
        <div className="overflow-x-auto">
          <table><thead><tr><th>Mã đơn</th><th>Đại lý</th><th>Giá trị</th><th>Trạng thái</th></tr></thead>
            <tbody>{orders.map(([id,dealer,value,state])=><tr key={id}><td>{id}</td><td>{dealer}</td><td>{money(value)}</td><td><span className={"pill state"+state}>{statuses[state]}</span></td></tr>)}</tbody>
          </table>
        </div>
      </section>
      <section className="panel">
        <div className="panel-heading"><h2>Sản phẩm bán chạy</h2><span>Đã bán</span></div>
        {products.map(({name,icon:Icon,qty},i)=><div className={"product tone"+i} key={name}>
          <span className="tile"><Icon size={20}/></span><div>{name}<div className="bar"><i style={{width:qty+"%"}}/></div></div><b>{days===7?qty:qty*2-7}</b>
        </div>)}
      </section>
    </div>
  </>;
}

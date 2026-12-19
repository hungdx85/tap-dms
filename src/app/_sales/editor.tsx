import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Trash2 } from "lucide-react";
import { Buyer, Products } from "./common";
import { amounts, approval, lines, lookup, money, payments, today, type DocumentRow, type Price, type Props } from "./data";

type Row={id:string;qty:number;rate:number;override:string;reason:string};
type Resolved={key:string;price:Price|null};
const priceKey=(buyer:string,row:Row)=>[buyer,row.id,row.qty].join("/");

export function Editor({data,run,quote,item}:Props&{quote:boolean;item?:DocumentRow}){
  const original=item?lines(data,item):[];
  const [buyer,setBuyer]=useState(item?.dealer_id??"");
  const [days,setDays]=useState(item?.payment_term_days??0);
  const [rows,setRows]=useState<Row[]>(()=>original.map(i=>({
    id:i.product_id,qty:i.quantity,rate:i.vat_rate,override:i.unit_price===i.system_price?"":String(i.unit_price),
    reason:approval(data,i)?.reason??""
  })));
  const [prices,setPrices]=useState<Resolved[]>([]);
  const [error,setError]=useState("");
  const [retry,setRetry]=useState(0);
  const customer=data.dealers.find(d=>d.id===buyer);
  const keys=JSON.stringify(rows.filter(r=>r.qty>0).map(r=>priceKey(buyer,r)));
  useEffect(()=>{
    if(!buyer)return;
    let live=true;
    const timer=setTimeout(async()=>{
      const list:string[]=JSON.parse(keys);
      const values=await Promise.all(list.map(async key=>{
        const [,id,qty]=key.split("/");
        return {key,price:await lookup(buyer,id,+qty).catch(()=>null)};
      }));
      if(live)setPrices(values);
    },180);
    return ()=>{live=false;clearTimeout(timer);};
  },[keys,buyer,retry]);
  function update(id:string,patch:Partial<Row>){
    setRows(rows.map(r=>r.id===id?{...r,...patch}:r));
  }
  const calculated=rows.map(r=>{
    const expected=prices.find(v=>v.key===priceKey(buyer,r))?.price;
    const applied=r.override===""?expected?.system_price??0:Number(r.override);
    const old=original.find(i=>i.product_id===r.id);
    const changed=old&&expected&&(old.system_price!==expected.system_price||old.price_list_id!==expected.price_list_id||old.min_quantity!==expected.min_quantity);
    return {r,expected,applied,changed,adjusted:!!expected&&applied!==expected.system_price,...amounts(applied,r.qty,r.rate)};
  });
  const net=calculated.reduce((sum,r)=>sum+r.net,0);
  const vat=calculated.reduce((sum,r)=>sum+r.vat,0);
  const adjusted=calculated.some(r=>r.adjusted);
  const changed=calculated.some(r=>r.changed);
  return <form className="panel paper" onSubmit={e=>{
    e.preventDefault();
    const fd=new FormData(e.currentTarget);
    if(!rows.length||calculated.some(c=>!c.expected))return setError("Mỗi sản phẩm cần có một mức giá hợp lệ.");
    if(calculated.some(c=>c.adjusted&&!c.r.reason.trim()))return setError("Vui lòng nhập lý do điều chỉnh giá.");
    const payload={
      kind:quote?"QT":"SO",id:item?.id??null,revision:item?.revision??null,dealer_id:buyer,
      payment_method:String(fd.get("method")),payment_term_days:days,notes:String(fd.get("notes")),
      expires_on:quote?String(fd.get("expires")):null,
      lines:calculated.map(({r,expected,applied})=>({product_id:r.id,quantity:r.qty,vat_rate:r.rate,
        expected:expected??null,unit_price:applied,reason:r.reason.trim()}))
    };
    void run("save",payload,adjusted?"Đã lưu và gửi yêu cầu duyệt giá.":"Đã lưu bản nháp.");
  }}>
    <h2>{item?"Sửa "+item.number:quote?"Lập báo giá":"Tạo đơn hàng"}</h2>
    <div className="fields">
      <Buyer data={data} value={buyer} disabled={!!(item&&"quotation_id" in item&&item.quotation_id)}
        change={id=>{setBuyer(id);setDays(data.dealers.find(d=>d.id===id)?.payment_term_days??0)}}/>
      <label>Thanh toán<select name="method" defaultValue={item?.payment_method??"bank_transfer"}>
        {Object.entries(payments).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label>
      <label>Thời hạn (ngày)<input type="number" required min={0} max={2147483647} value={days} onChange={e=>setDays(+e.target.value)}/></label>
      {quote&&<label>Hiệu lực đến<input type="date" name="expires" required min={today()} defaultValue={item&&"expires_on" in item?item.expires_on:today(14)}/></label>}
    </div>
    {customer&&<p>{[customer.address,customer.ward,customer.province,customer.phone,data.profiles.find(p=>p.id===customer.sales_rep_id)?.full_name].filter(Boolean).join(" · ")}</p>}
    <h3>Sản phẩm · Đơn giá trước VAT</h3>
    <Products data={data} add={id=>{
      const existing=rows.find(r=>r.id===id);
      if(existing)update(id,{qty:existing.qty+1});
      else setRows([...rows,{id,qty:1,rate:10,override:"",reason:""}]);
    }}/>
    <p>Thuế suất VAT mặc định 10% chỉ để minh họa. Bạn có thể điều chỉnh thuế suất cho từng dòng. Tiền thuế được làm tròn đến đồng gần nhất, từ 0,5 đồng làm tròn lên.</p>
    {calculated.map(({r,applied,expected,adjusted,total,vat})=>{
      const p=data.products.find(p=>p.id===r.id);
      const available=data.balances.find(b=>b.product_id===r.id)?.available_quantity??0;
      return <div className="sale-line" key={r.id}>
        <div className="sales-bar"><strong>{p?.sku} · {p?.name}</strong>
          <button type="button" title="Bỏ sản phẩm" onClick={()=>setRows(rows.filter(x=>x!==r))}><Trash2 size={17}/></button></div>
        {!quote&&<p>Khả dụng {available} · Yêu cầu {r.qty} {r.qty>available&&<strong className="text-amber-700"> · Thiếu {r.qty-available}, vẫn có thể xác nhận đơn và chờ hàng</strong>}</p>}
        {expected?<small>{expected.price_code} · Từ {expected.min_quantity} {p?.unit} · Giá hệ thống {money(expected.system_price)}</small>:
          <small>{!buyer?"Chọn đại lý để tra giá":expected===null?"Chưa tìm thấy giá hợp lệ hoặc kết nối bị gián đoạn.":"Đang tính giá…"}</small>}
        <div className="fields">
          <label>Số lượng<input type="number" min={1} max={2147483647} required value={r.qty||""} onChange={e=>update(r.id,{qty:+e.target.value})}/></label>
          <label>Đơn giá áp dụng<input type="number" min={0} max={999999999999999} value={r.override} placeholder={String(applied)} onChange={e=>update(r.id,{override:e.target.value})}/></label>
          <label>VAT (%)<input type="number" min={0} max={100} step="0.01" required value={r.rate} onChange={e=>update(r.id,{rate:+e.target.value})}/></label>
          {adjusted&&<label>Lý do điều chỉnh giá<input required value={r.reason} onChange={e=>update(r.id,{reason:e.target.value})}/></label>}
        </div>
        <div className="sales-bar"><button type="button" onClick={()=>update(r.id,{override:"",reason:""})}>Dùng giá hệ thống</button>
          <span>VAT {money(vat)} · <b>{money(total)}</b></span></div>
      </div>;
    })}
    <label>Ghi chú<textarea name="notes" defaultValue={item?.notes??""}/></label>
    <Totals net={net} vat={vat}/>
    {item&&<p>Khi bạn lưu, yêu cầu mới sẽ thay thế yêu cầu cũ. Giá điều chỉnh cần được duyệt lại.</p>}
    {changed&&<label key={JSON.stringify(prices)} className="inline-check"><input type="checkbox" required/>Tôi xác nhận mức giá mới của hệ thống.</label>}
    {changed&&<p>Giá cũ → giá mới: {calculated.filter(c=>c.changed).map(c=>data.products.find(p=>p.id===c.r.id)?.sku+" "+money(original.find(i=>i.product_id===c.r.id)!.system_price)+" → "+money(c.expected!.system_price)).join(" · ")}</p>}
    {error&&<p role="alert">{error}</p>}
    <div className="buttons"><Button type="button" variant="outline" onClick={()=>{setPrices([]);setRetry(retry+1)}}>Tra lại giá</Button>
    <Button className="primary" disabled={!rows.length||calculated.some(c=>!c.expected)}>{adjusted?"Lưu và gửi duyệt giá":"Lưu nháp"}</Button></div>
  </form>;
}

export function Totals({net,vat}:{net:number;vat:number}){
  return <div className="totals">
    <span>Trước VAT <b>{money(net)}</b></span><span>VAT <b>{money(vat)}</b></span>
    <strong>Tổng cộng <b>{money(net+vat)}</b></strong>
  </div>;
}

"use client";

import {useEffect,useMemo,useState} from "react";
import Link from "next/link";
import Image from "next/image";
import {Box, Check, ChevronLeft, ChevronRight, CircleUserRound, PackageCheck, Search, ShoppingCart, Trash2} from "lucide-react";
import {Brand} from "@/components/brand";
import {company} from "@/lib/company";
import {amounts,money,payments,statuses} from "@/lib/sales-format";

type Product={
  id:string;sku:string;name:string;model:string;brand:string;category:string;unit:string;
  warranty_months:number;origin:string;specifications:Record<string,unknown>;
  images:string[];available:boolean;tiers:{min:number;price:number}[];
};
type Cart=Record<string,number>;
type Order={
  id:string;number:string;date:string;status:string;address:string;payment:string;
  reason:string|null;confirmed:string|null;note:string;net:number;vat:number;total:number;
  lines:{id:string;sku:string;name:string;qty:number;price:number;total:number;waiting:boolean}[];
};
export type Store={
  products:Product[];cart:Cart;version:string;orders:Order[];
  profile:{name:string;code:string;contact:string;email:string;phone:string;address:string;
    sales:string;salesEmail:string;salesPhone:string;days:number};
};
const productUrl=(p:Product)=>"/portal/san-pham/"+encodeURIComponent(p.sku);
const orderUrl=(o:Order)=>"/portal/don-hang/"+o.id;
const priceFor=(p:Product,q:number)=>p.tiers.filter(t=>t.min<=q).at(-1)?.price;
const time=(iso:string)=>new Date(iso).toLocaleString("vi-VN",{timeZone:"Asia/Ho_Chi_Minh"});
const clean=(s:string)=>s.toLowerCase().normalize("NFD").replace(/\p{M}/gu,"").replaceAll("đ","d");
type Add=(items:Cart)=>void;

function Photo({path,session,name}:{path?:string;session:string;name:string}){
  const [failed,setFailed]=useState(false);
  return path&&!failed?<Image alt={name} src={"/auth/portal/image?v="+session+"&path="+encodeURIComponent(path)}
    width={440} height={320} unoptimized onError={()=>setFailed(true)}/>:<Box size={54} color="#8ca5ca"/>;
}
function Quantity({value,change}:{value:number;change:(n:number)=>void}){
  const [draft,setDraft]=useState(String(value));
  return <div className="qty">
    <button aria-label="Giảm" disabled={value<=1} onClick={()=>change(value-1)}>−</button>
    <input aria-label="Số lượng" type="number" min={1} max={999999} value={draft} onChange={e=>setDraft(e.target.value)}
      onKeyDown={e=>{if(e.key==="Enter")e.currentTarget.blur()}}
      onBlur={()=>{const q=Number(draft);if(Number.isInteger(q)&&q>0&&q<=999999&&q!==value)change(q);else setDraft(String(value))}}/>
    <button aria-label="Tăng" disabled={value>=999999} onClick={()=>change(value+1)}>+</button>
  </div>
}
function Article({p,session,add,detail=false,count}:{p:Product;session:string;add:Add;detail?:boolean;count:number}){
  const [qty,setQty]=useState(p.tiers[0]?.min??1);
  const [index,setIndex]=useState(0);
  const price=priceFor(p,qty+count);
  return <article className={detail?"sheet focus-product":"sheet"}>
    <div>
      <Link prefetch={false} className="shot" href={productUrl(p)}><Photo key={index} name={p.name} path={p.images[index]} session={session}/></Link>
      {detail&&<><div className="line">{p.images.map((path,i)=><button className="thumb" aria-pressed={index===i} key={path} onClick={()=>setIndex(i)}>
        <Photo path={path} name={"Ảnh "+(i+1)} session={session}/></button>)}</div><small>Hình ảnh minh họa</small></>}
    </div>
    <div className="info">
      <div className="line"><small>{p.sku}</small><span className={p.available?"stock":"stock out"}>{p.available?"Còn hàng":"Hết hàng"}</span></div>
      <h2><Link prefetch={false} href={productUrl(p)}>{p.name}</Link></h2>
      <small>{p.brand} · {p.model||p.category} · {p.warranty_months?"BH "+p.warranty_months+" tháng":"Không bảo hành"}</small>
      {detail&&<>
        <dl>{Object.entries(p.specifications).map(([key,val])=><div key={key}><dt>{key}</dt><dd>{typeof val==="object"?JSON.stringify(val):String(val)}</dd></div>)}</dl>
        <p>{p.category} · Đơn vị {p.unit} {p.origin&&" · "+p.origin}</p>
        {!p.available&&<p>Vẫn có thể đặt. TAP sẽ phân bổ khi có hàng.</p>}
        {p.tiers.map(t=><div className="line" key={t.min}>Từ {t.min} {p.unit}<b>{money(t.price)}</b></div>)}
      </>}
      <div className="cost">{price===undefined?"Chưa có giá":money(price)} {count>0&&<small>· Đã có {count} trong giỏ</small>}</div>
      <div className="line">
        <Quantity key={qty} value={qty} change={setQty}/>
        <button className="buy" disabled={price===undefined} onClick={()=>add({[p.id]:qty})}><ShoppingCart size={17}/>Thêm</button>
      </div>
    </div>
  </article>
}

function Catalog({products,session,add,cart}:{products:Product[];session:string;add:Add;cart:Cart}){
  const [search,setSearch]=useState("");
  const [category,setCategory]=useState("");
  const [brand,setBrand]=useState("");
  const [available,setAvailable]=useState(false);
  const [page,setPage]=useState(0);
  const index=useMemo(()=>products.map(p=>clean([p.name,p.sku,p.model].join(" "))),[products]);
  const query=clean(search.trim());
  const rows=products.filter((p,i)=>(!category||category===p.category)&&(!brand||brand===p.brand)&&(!available||p.available)&&
    index[i].includes(query));
  return <>
    <div className="line"><h1>Danh mục sản phẩm</h1><small>{rows.length} sản phẩm · Giá chưa VAT · Ảnh minh họa</small></div>
    <div className="filters8">
      <label><Search size={19}/><input type="search" placeholder="Tìm tên sản phẩm, SKU, model…" value={search} onChange={e=>{setSearch(e.target.value);setPage(0)}}/></label>
      <select aria-label="Thương hiệu" value={brand} onChange={e=>{setBrand(e.target.value);setPage(0)}}>
        <option value="">Tất cả thương hiệu</option>{[...new Set(products.map(p=>p.brand))].sort().map(b=><option key={b}>{b}</option>)}
      </select>
      <label><input type="checkbox" checked={available} onChange={e=>{setAvailable(e.target.checked);setPage(0)}}/>Còn hàng</label>
    </div>
    <div className="rail">{["",...new Set(products.map(p=>p.category))].map(c=>
      <button key={c} aria-pressed={category===c} onClick={()=>{setCategory(c);setPage(0)}}>{c||"Tất cả"}</button>)}</div>
    <div className="shelf">{rows.slice(page*12,page*12+12).map(p=><Article key={p.id} p={p} count={cart[p.id]||0} session={session} add={add}/>)}</div>
    {!rows.length?<p>Không có sản phẩm phù hợp.</p>:<div className="pager">
      <button disabled={!page} aria-label="Trang trước" onClick={()=>{setPage(page-1);scrollTo(0,0)}}><ChevronLeft/></button>
      {page+1} / {Math.ceil(rows.length/12)}
      <button disabled={(page+1)*12>=rows.length} aria-label="Trang sau" onClick={()=>{setPage(page+1);scrollTo(0,0)}}><ChevronRight/></button>
    </div>}
  </>
}

function Totals({net,vat}:{net:number;vat:number}){
  return <><div className="line">Tiền hàng<b>{money(net)}</b></div>
    <div className="line">VAT 10%<b>{money(vat)}</b></div>
    <div className="line">Tổng cộng<strong className="cost">{money(net+vat)}</strong></div></>
}

function History({orders,selected,add}:{orders:Order[];selected?:string;add:Add}){
  const rows=orders.filter(o=>!selected||o.id===selected);
  return <><h1>{selected?"Chi tiết đơn hàng":"Đơn hàng online"}</h1>
    {!rows.length&&<p>Không có đơn hàng.</p>}
    {rows.map(o=><section key={o.id} className="sheet">
      <div className="line"><h2><Link prefetch={false} href={orderUrl(o)}>{o.number} ›</Link></h2>
        <span className="stock">{statuses[o.status]} {o.lines.some(l=>l.waiting)&&"· Chờ hàng"}</span></div>
      <small>{time(o.date)} · {payments[o.payment]}</small>
      {selected?<><p>{o.address}</p>{o.note&&<p>{o.note}</p>}
        {o.reason&&<p>{o.status==="cancelled"?"Lý do hủy":"Lý do từ chối"} · {o.reason}</p>}
        <b>{o.confirmed?"Đã xác nhận theo giá đã gửi · "+time(o.confirmed):"Giá đã gửi"}</b>
        {o.lines.map(l=><div className="line row8" key={l.id}><div>{l.name}<small>{l.sku} · {l.qty} × {money(l.price)} {l.waiting&&"· Chờ hàng"}</small></div><b>{money(l.total)}</b></div>)}
        <Totals net={o.net} vat={o.vat}/>
        <button className="buy" onClick={()=>add(Object.fromEntries(o.lines.map(l=>[l.id,l.qty])))}>Thêm lại vào giỏ theo giá hiện tại</button>
      </>:<div className="line"><Link prefetch={false} href={orderUrl(o)}>{o.lines[0]?.name} {o.lines.length>1&&" +"+(o.lines.length-1)}</Link><b>{money(o.total)}</b></div>}
    </section>)}</>
}

export default function Shop({page,selected,store,session}:{page:string;selected?:string;store:Store;session:string}){
  const {profile:d,products,orders}=store;
  const [cart,setCart]=useState(store.cart);
  const [version,setVersion]=useState(store.version);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const [error,setError]=useState("");
  const [payment,setPayment]=useState("bank_transfer");
  const [note,setNote]=useState("");
  const checkout=page==="dat-hang";
  const item=products.find(p=>p.sku===selected);
  const rows=Object.entries(cart).map(([id,q])=>{
    const p=products.find(p=>p.id===id);
    const price=p&&priceFor(p,q);
    return {p,id,q,price,sum:q*(price??0)};
  });
  const net=rows.reduce((n,r)=>n+r.sum,0);
  const vat=rows.reduce((n,r)=>n+amounts(r.price??0,r.q,10).vat,0);
  const missing=rows.some(r=>r.price===undefined);
  const count=rows.reduce((n,r)=>n+r.q,0);
  useEffect(()=>{
    const verify=async()=>{
      if(document.hidden)return;
      try{
        const res=await fetch("/auth/portal/status",{method:"POST",headers:{"Content-Type":"application/json","x-tap-version":session},body:"{}"});
        if(!res.ok)location.replace("/portal/login");
      }catch{setError("Mất kết nối. Vui lòng tải lại trang.");}
    };
    const restore=(e:PageTransitionEvent)=>{if(e.persisted)location.reload()};
    window.addEventListener("pageshow",restore);
    document.addEventListener("visibilitychange",verify);
    const timer=setInterval(verify,60000);
    return ()=>{clearInterval(timer);window.removeEventListener("pageshow",restore);document.removeEventListener("visibilitychange",verify)};
  },[session]);
  async function save(op:string,next?:Cart){
    if(busy)return;
    setBusy(true);setError("");setNotice("");
    try{
      const res=await fetch("/auth/portal/"+op,{method:"POST",headers:{"Content-Type":"application/json","x-tap-version":session},
        body:JSON.stringify({version,cart:next,payment,note,prices:Object.fromEntries(rows.map(r=>[r.id,r.price]))})});
      if(res.status===403){location.replace("/portal/login");return}
      const value=await res.json();
      if(!res.ok)throw Error(value.message);
      if(op==="logout"){location.replace("/portal/login");return}
      if(op==="checkout"){location.replace("/portal/don-hang/"+value);return}
      if(next){setCart(next);setVersion(value);setNotice("Đã cập nhật giỏ hàng");}
    }catch(e){setError((e as Error).message);}
    finally{setBusy(false);}
  }
  function add(items:Cart){
    const next={...cart};
    for(const [id,q] of Object.entries(items)){
      const p=products.find(x=>x.id===id);
      next[id]=(next[id]||0)+q;
      if(!p||priceFor(p,next[id])===undefined){setError("Sản phẩm ngừng bán hoặc chưa có giá. Hãy kiểm tra danh mục.");return;}
    }
    void save("cart",next);
  }
  return <>
    <header><nav>
      <Link prefetch={false} href="/portal"><Brand/></Link>
      <Link prefetch={false} href="/portal/san-pham" aria-current={page==="san-pham"}><Box/>Sản phẩm</Link>
      <Link prefetch={false} href="/portal/don-hang" aria-current={page==="don-hang"}><PackageCheck/>Đơn hàng</Link>
      <Link prefetch={false} href="/portal/gio-hang" aria-current={page==="gio-hang"||checkout}><ShoppingCart/>Giỏ ({count})</Link>
      <Link prefetch={false} href="/portal/tai-khoan" aria-current={page==="tai-khoan"}><CircleUserRound/>{d.code}</Link>
    </nav></header>
    <main>
      <div className="line"><small>{d.name}</small>{(page!=="san-pham"||selected)&&<Link prefetch={false} href={selected?"/portal/"+page:"/portal"}>← {page==="don-hang"&&selected?"Đơn hàng":"Sản phẩm"}</Link>}</div>
      {error?<div role="alert">{error} <button onClick={()=>location.reload()}>Tải lại</button></div>:
        notice&&<Link prefetch={false} role="status" href="/portal/gio-hang"><Check size={16}/>{notice} · Xem giỏ ›</Link>}
      <fieldset disabled={busy}>
        {page==="san-pham"&&(selected?item?<Article detail p={item} count={cart[item.id]||0} session={session} add={add}/>:<p>Sản phẩm không khả dụng.</p>:
          <Catalog {...{products,session,cart,add}}/>)}
        {page==="don-hang"&&<History {...{orders,selected,add}}/>}
        {page==="tai-khoan"&&<><h1>Tài khoản đại lý</h1><section className="sheet">
          <h2>{d.name} · {d.code}</h2><p>{d.contact} · {d.phone}</p><p>{d.address}</p><p>Email đăng nhập · {d.email}</p>
          <h2>Nhân viên phụ trách</h2><p>{d.sales} · {d.salesPhone||company.phone} · {d.salesEmail}</p>
          <button className="buy" onClick={()=>save("logout")}>Đăng xuất</button></section></>}
        {(page==="gio-hang"||checkout)&&<>
          <h1>{checkout?"Xác nhận đặt hàng":"Giỏ hàng"}</h1>
          {!rows.length?<Link prefetch={false} href="/portal">Giỏ trống · Chọn sản phẩm</Link>:<div className="basket">
            <section className="sheet">{rows.map(({p,id,q,price,sum})=><div className="line row8" key={id}>
              <div className="thumb"><Photo session={session} path={p?.images[0]} name={p?.name||""}/></div>
              <div className="grow"><b>{p?.name||"Sản phẩm ngừng bán"}</b>
                <small>{p?.sku} · {price===undefined?"Chưa có giá":money(price)} {p&&!p.available&&"· Hết hàng, có thể đặt"}</small>
                {p&&p.tiers.length>1&&<small>{p.tiers.map(t=>"Từ "+t.min+" × "+money(t.price)).join(" · ")}</small>}</div>
              {checkout?<b>× {q}</b>:<Quantity key={q} value={q} change={n=>save("cart",{...cart,[id]:n})}/>}
              <b>{money(sum)}</b>
              {!checkout&&<button aria-label="Xóa sản phẩm" onClick={()=>{const next={...cart};delete next[id];void save("cart",next)}}><Trash2 size={18}/></button>}
            </div>)}</section>
            <section className="sheet">
              <h2>Giao đến</h2><p>{d.contact} · {d.phone}</p><p>{d.address}</p>
              {checkout&&<>
                <label>Thanh toán<select value={payment} onChange={e=>setPayment(e.target.value)}>
                  {Object.entries(payments).filter(([k])=>k!=="credit"||d.days>0).map(([k,v])=><option key={k} value={k}>{v}{k==="credit"&&" · "+d.days+" ngày"}</option>)}
                </select></label>
                <label>Ghi chú<textarea maxLength={1000} value={note} onChange={e=>setNote(e.target.value)}/></label>
                <Link prefetch={false} href="/portal/gio-hang">Sửa giỏ hàng</Link>
              </>}
              {missing?<p>Vui lòng điều chỉnh sản phẩm chưa có giá trong giỏ.</p>:<>
                <Totals net={net} vat={vat}/>
                {checkout?<button className="buy" onClick={()=>save("checkout")}>Gửi đơn cho TAP</button>:<Link prefetch={false} className="buy" href="/portal/dat-hang">Tiến hành đặt hàng</Link>}
              </>}
            </section>
          </div>}
        </>}
      </fieldset>
      <footer>{company.name} · {company.phone}</footer>
    </main>
  </>;
}

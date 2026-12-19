import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Trash2 } from "lucide-react";
import { Buyer, Products, Badge } from "./common";
import { lookup, money, scopes, today, listState, type List, type Price, type Props, type Tier } from "./data";
import { download, read } from "./excel";

export function Prices({data,manager,run,item}:{item?:List}&Props){
  const [scope,setScope]=useState(item?.scope_type??"standard");
  const [target,setTarget]=useState(item?.dealer_id??item?.dealer_group_id??"");
  const [tiers,setTiers]=useState<Tier[]>(()=>data.tiers.filter(t=>t.price_list_id===item?.id)
    .sort((a,b)=>a.product_id.localeCompare(b.product_id)||a.min_quantity-b.min_quantity)
    .map(({product_id,min_quantity,unit_price})=>({product_id,min_quantity,unit_price})));
  const [error,setError]=useState("");
  function add(product_id:string){
    const min_quantity=Math.max(0,...tiers.filter(t=>t.product_id===product_id).map(t=>t.min_quantity))+1;
    setTiers([...tiers,{product_id,min_quantity,unit_price:0}]);
  }
  return <form className="panel paper" onSubmit={e=>{
    e.preventDefault();
    const fd=new FormData(e.currentTarget);
    const val=(k:string)=>String(fd.get(k)??"").trim();
    if(!tiers.length)return setError("Cần ít nhất một mức giá.");
    const row={id:item?.id??null,updated_at:item?.updated_at??null,code:item?.code??val("code"),name:val("name"),
      valid_from:val("start"),valid_until:val("end")||null,is_active:fd.has("active"),notes:val("notes"),
      scope_type:scope,target:target||null,items:tiers};
    void run("prices",{lists:[row]},"Đã lưu bảng giá.");
  }}>
    <div className="sales-bar"><h2>{item?.name??"Tạo bảng giá"}</h2>{item&&<Badge value={listState(item)}/>}</div>
    <fieldset disabled={!manager}>
      <div className="fields">
        <label>Mã bảng<input required name="code" readOnly={!!item} defaultValue={item?.code}/></label>
        <label>Tên bảng<input required name="name" defaultValue={item?.name}/></label>
        <label>Phạm vi<select value={scope} onChange={e=>{setScope(e.target.value);setTarget("")}}>
          {Object.entries(scopes).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
        {scope==="dealer"&&<Buyer data={data} value={target} change={setTarget}/>}
        {scope==="dealer_group"&&<label>Nhóm đại lý<select required value={target} onChange={e=>setTarget(e.target.value)}>
          <option value="">Chọn nhóm</option>{data.groups.filter(g=>g.is_active||g.id===target).map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label>}
        <label>Hiệu lực từ<input type="date" required name="start" defaultValue={item?.valid_from??today()}/></label>
        <label>Đến hết ngày<input type="date" name="end" defaultValue={item?.valid_until??""}/></label>
        <label>Ghi chú<input name="notes" defaultValue={item?.notes??""}/></label>
      </div>
      <label className="inline-check"><input type="checkbox" name="active" defaultChecked={item?.is_active??true}/>Đang áp dụng</label>
      <h3>Đơn giá chưa bao gồm VAT (VND)</h3>
      {manager&&<Products data={data} add={add}/>}
      {tiers.map((t,i)=>{
        const p=data.products.find(p=>p.id===t.product_id);
        return <div className="tier" key={i}>
          <div>{p?.name}<small>{p?.sku}</small></div>
          <label>SL tối thiểu<input required type="number" min={1} max={2147483647} value={t.min_quantity||""}
            onChange={e=>setTiers(tiers.map((x,k)=>k===i?{...x,min_quantity:+e.target.value}:x))}/></label>
          <label>Đơn giá<input required type="number" min={0} max={999999999999999} value={t.unit_price}
            onChange={e=>setTiers(tiers.map((x,k)=>k===i?{...x,unit_price:+e.target.value}:x))}/></label>
          {manager&&<div className="buttons"><button type="button" onClick={()=>add(t.product_id)}>+ Thêm mức giá</button>
            <button type="button" title="Xóa mức giá" onClick={()=>setTiers(tiers.filter(x=>x!==t))}><Trash2 size={17}/></button></div>}
        </div>;
      })}
    </fieldset>
    {error&&<p role="alert">{error}</p>}
    {manager&&<Button className="primary">Lưu bảng giá</Button>}
  </form>;
}

export function Simulator({data}:Props){
  const [buyer,setBuyer]=useState("");
  const [id,setId]=useState("");
  const [price,setPrice]=useState<Price>();
  const [msg,setMsg]=useState("");
  return <form className="panel paper" onChange={()=>{setPrice(undefined);setMsg("")}} onSubmit={async e=>{
    e.preventDefault();
    const fd=new FormData(e.currentTarget);
    setPrice(undefined);setMsg("Đang tra giá…");
    try{
      const result=await lookup(buyer,id,Number(fd.get("qty")),String(fd.get("date")));
      setPrice(result??undefined);setMsg(result?"":"Không có mức giá hợp lệ.");
    }catch{setMsg("Không thể tra cứu giá. Vui lòng thử lại.");}
  }}>
    <h2>Tra cứu giá bán sỉ</h2>
    <p>Giá riêng của đại lý được ưu tiên trước giá nhóm và giá bán sỉ. Trong cùng phạm vi, hệ thống chọn mốc số lượng cao nhất mà đơn hàng đáp ứng. Nếu trùng mốc, hệ thống ưu tiên bảng giá có ngày bắt đầu gần nhất, sau đó xét mã bảng giá theo thứ tự tăng dần.</p>
    <div className="fields">
      <Buyer data={data} value={buyer} change={setBuyer}/>
      <label>Sản phẩm<select required value={id} onChange={e=>setId(e.target.value)}><option value="">Chọn sản phẩm</option>
        {data.products.filter(p=>p.is_active).map(p=><option value={p.id} key={p.id}>{p.sku} · {p.name}</option>)}</select></label>
      <label>Số lượng<input required name="qty" type="number" min={1} defaultValue={1}/></label>
      <label>Ngày áp dụng<input required name="date" type="date" defaultValue={today()}/></label>
    </div>
    <Button className="primary">Tra giá</Button>
    {price&&<div className="notice"><strong>{money(price.system_price)} chưa bao gồm VAT</strong> · {scopes[price.scope_type]} · {price.price_code} · từ {price.min_quantity}</div>}
    {msg&&<p role="status">{msg}</p>}
  </form>;
}

export function PriceImport({data,run}:Props){
  const [preview,setPreview]=useState<Awaited<ReturnType<typeof read>>>();
  const [message,setMessage]=useState("");
  return <section className="panel paper">
    <h2>Nhập bảng giá mới</h2>
    <p>Mỗi lần nhập tối đa 500 dòng. Với giá bán sỉ (standard), để trống mã đối tượng. Với giá nhóm (dealer_group) hoặc giá riêng (dealer), nhập mã nhóm hoặc mã đại lý tương ứng. Nhập ngày ở dạng văn bản YYYY-MM-DD, trạng thái là 1 hoặc 0 và đơn giá chưa bao gồm VAT là số nguyên. Hệ thống không ghi đè bảng giá đã có.</p>
    <Button variant="outline" onClick={()=>download(data).catch(()=>setMessage("Không thể tải tệp mẫu."))}>Tải mẫu .xlsx</Button>
    <input aria-label="Tệp bảng giá" type="file" accept=".xlsx" disabled={message==="Đang đọc…"} onChange={async e=>{
      const file=e.target.files?.[0];setPreview(undefined);if(!file)return;
      setMessage("Đang đọc…");
      try{setPreview(await read(file,data));setMessage("");}catch(err){setMessage(err instanceof Error?err.message:"Tệp không hợp lệ.");}
    }}/>
    {message&&<p>{message}</p>}
    {preview?.errors.map(s=><p key={s} role="alert">{s}</p>)}
    {preview?.lists.map(l=><details key={l.code} open><summary>{l.code} · {l.name} · {l.items.length} mức</summary>
      {l.items.map(t=><p key={t.product_id+t.min_quantity}>{data.products.find(p=>p.id===t.product_id)?.sku} · Từ {t.min_quantity} · {money(t.unit_price)}</p>)}
    </details>)}
    {preview&&<Button className="primary" disabled={!!preview.errors.length||!preview.lists.length}
      onClick={()=>run("prices",{lists:preview.lists},"Đã nhập "+preview.lists.length+" bảng giá.")}>Xác nhận nhập {preview.lists.length} bảng</Button>}
  </section>;
}

import { useState } from "react";
import { Search } from "lucide-react";
import { statuses, match, type Data } from "./data";

export function Badge({value}:{value:string}){
  return <span className={"stage "+value}>{statuses[value]??value}</span>;
}
export function Buyer({data,value,change,disabled=false}:{data:Data;value:string;change:(id:string)=>void;disabled?:boolean}){
  return <label>Đại lý<select required disabled={disabled} value={value} onChange={e=>change(e.target.value)}>
    <option value="">Chọn đại lý</option>
    {data.dealers.filter(d=>d.is_active||d.id===value).map(d=><option key={d.id} value={d.id}>{d.code} · {d.name}</option>)}
  </select></label>;
}
export function Products({data,add}:{data:Data;add:(id:string)=>void}){
  const [q,setQ]=useState("");
  const [open,setOpen]=useState(false);
  const results=data.products.filter(p=>p.is_active&&match(q,p.sku,p.name));
  function choose(id:string){
    add(id);setQ("");setOpen(false);
  }
  return <div className="picker" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false)}}><Search size={17}/>
    <input aria-label="Tìm sản phẩm" placeholder="Tìm theo SKU hoặc tên sản phẩm…" value={q} onFocus={()=>setOpen(true)}
      onClick={()=>setOpen(true)} onChange={e=>{setQ(e.target.value);setOpen(true)}} onKeyDown={e=>{
        if(e.key==="Escape")setOpen(false);
        if(e.key==="Enter"){e.preventDefault();if(open&&results[0])choose(results[0].id);}
      }}/>
    {open&&<div onMouseDown={e=>e.preventDefault()}>
      {results.map(p=>
        <button type="button" key={p.id} onClick={()=>choose(p.id)}>{p.name} · {p.sku}</button>)}
      <small>Không tìm thấy sản phẩm? Hãy thử từ khóa khác.</small>
    </div>}
  </div>;
}

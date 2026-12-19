import { useState } from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { provinces, provinceLabel } from "./geography";
import { isDemo, check, duplicates, errorsFor, status, typeLabel, types, type Dealer, type DirectoryData, type Group, type Save } from "./data";

function Footer({active=true}:{active?:boolean}){
  return <footer><label><input type="checkbox" name="is_active" defaultChecked={active}/> Hoạt động</label>
    <Button className="primary">Lưu thay đổi</Button></footer>;
}

export function GroupForm({item,save}:{item?:Group;save:Save}){
  return <form onSubmit={event=>{
    event.preventDefault();
    const form=new FormData(event.currentTarget);
    void save(async()=>{
      const row={code:String(form.get("code")).trim().toUpperCase(),name:String(form.get("name")).trim(),
        description:String(form.get("description")).trim(),is_active:form.has("is_active")};
      if(!row.name||!/^[A-Z0-9_-]{1,32}$/.test(row.code))throw Error("Vui lòng nhập tên nhóm và mã nhóm. Mã nhóm gồm 1–32 ký tự, chỉ dùng chữ cái A–Z, chữ số, dấu gạch ngang hoặc gạch dưới.");
      const db=createClient().from("dealer_groups");
      const result=await (item?db.update(row).eq("id",item.id):db.insert(row)).select("id").single();
      check(result.error);
      return "Đã lưu nhóm "+row.name;
    });
  }}>
    <div className="fields">
      <label>Mã nhóm *<input required name="code" maxLength={32} defaultValue={item?.code}/></label>
      <label>Tên nhóm *<input required name="name" defaultValue={item?.name}/></label>
      <label className="wide">Mô tả<textarea name="description" defaultValue={item?.description??""}/></label>
    </div>
    <Footer active={item?.is_active}/>
  </form>;
}

type Props={data:DirectoryData;item?:Dealer;save:Save};
export function DealerForm({data,item,save}:Props){
  const [province,setProvince]=useState(item?.province??"");
  const [ward,setWard]=useState(item?.ward??"");
  const [manual,setManual]=useState(false);
  const [phone,setPhone]=useState(item?.phone??"");
  const [tax,setTax]=useState(item?.tax_code??"");
  const warnings=duplicates(data.dealers.filter(d=>d.id!==item?.id),phone,tax);
  const reps=data.reps.filter(r=>r.is_active||r.id===item?.sales_rep_id);
  function field(key:keyof Dealer,title:string,required=false,type="text"){
    return <label>{title}{required?" *":""}<input name={key} required={required} type={type}
      min={type==="number"?0:undefined} defaultValue={String(item?.[key]??"")}/></label>;
  }
  return <form onSubmit={event=>{
    event.preventDefault();
    const form=new FormData(event.currentTarget);
    const get=(key:string)=>String(form.get(key)??"").trim();
    const amount=(key:string)=>get(key)?Number(get(key)):null;
    void save(async()=>{
      const code=manual?get("code"):"";
      const values={
        name:get("name"),dealer_type:get("dealer_type"),dealer_group_id:get("dealer_group_id")||null,
        sales_rep_id:get("sales_rep_id"),legal_name:get("legal_name"),tax_code:tax.trim(),contact_name:get("contact_name"),
        phone:phone.trim(),email:get("email"),address:get("address"),province:get("province"),ward:get("ward"),
        credit_limit:amount("credit_limit"),payment_term_days:amount("payment_term_days"),
        notes:get("notes"),is_active:form.has("is_active")
      };
      if(manual&&!code)throw Error("Nhập mã đại lý.");
      const errors=errorsFor({...values,code});
      if(errors.length)throw Error(errors.join(" · "));
      const db=createClient().from("dealers");
      const result=await (item?db.update(values).eq("id",item.id):db.insert({...values,code})).select("code").single();
      check(result.error);
      return "Đã lưu đại lý "+result.data?.code;
    });
  }}>
    <h3>Thông tin chung</h3>
    <div className="fields">
      {item?<label>Mã đại lý<input readOnly value={item.code}/></label>:
        <label>Cấp mã<select value={manual?"manual":"auto"} onChange={e=>setManual(e.target.value==="manual")}>
          <option value="auto">Tự tạo khi lưu (DL-xxxxx)</option><option value="manual">Nhập thủ công</option>
        </select></label>}
      {manual&&field("code","Mã đại lý",true)}
      {field("name","Tên đại lý",true)}
      <label>Loại đại lý *<select name="dealer_type" defaultValue={item?.dealer_type}>
        {types.map(([v,label])=><option key={v} value={v}>{label}</option>)}
      </select></label>
      <label>Nhóm đại lý<select name="dealer_group_id" defaultValue={item?.dealer_group_id??""}>
        <option value="">Chưa phân nhóm</option>
        {data.groups.filter(g=>g.is_active||g.id===item?.dealer_group_id).map(g=><option key={g.id} value={g.id}>{g.name}</option>)}
      </select></label>
    </div>
    <h3>Thông tin pháp lý</h3>
    <div className="fields">{field("legal_name","Tên pháp lý")}
      <label>Mã số thuế<input value={tax} onChange={e=>setTax(e.target.value)}/></label>
    </div>
    <h3>Thông tin liên hệ và địa chỉ</h3>
    <div className="fields">
      {field("contact_name","Người liên hệ")}
      <label>Điện thoại<input type="tel" value={phone} onChange={e=>setPhone(e.target.value)}/></label>
      {field("email","Email",false,"email")}
      {field("address","Địa chỉ",true)}
      <label>Tỉnh, thành phố *
        <select name="province" required value={province} onChange={event=>{
          setProvince(event.target.value);
          setWard("");
        }}>
          <option value="">Chọn tỉnh hoặc thành phố</option>
          {item?.province&&!provinces.includes(item.province)&&<option>{item.province}</option>}
          {provinces.map(p=><option key={p} value={p}>{provinceLabel(p)}</option>)}
        </select>
      </label>
      <label>Phường, xã, đặc khu
        <input name="ward" list="ward-options" value={ward} onChange={e=>setWard(e.target.value)}
          placeholder="Nhập tên đơn vị hành chính"/>
        <datalist id="ward-options">
          {[...new Set(data.dealers.filter(d=>d.province===province).map(d=>d.ward))].map(w=>w&&<option key={w} value={w}/>)}
        </datalist>
      </label>
    </div>
    {!!warnings.length&&<p role="status" className="warning">{warnings.join(" · ")} với đại lý khác. Vui lòng kiểm tra lại trước khi lưu.</p>}
    <h3>Nhân viên phụ trách</h3>
    <div className="fields"><label className="wide">Nhân viên kinh doanh *<select name="sales_rep_id" required defaultValue={item?.sales_rep_id??(reps.length===1?reps[0].id:"")}>
      <option value="">Chọn nhân viên</option>{reps.map(r=><option key={r.id} value={r.id}>{r.full_name}</option>)}
    </select></label></div>
    <h3>Chính sách thanh toán</h3>
    <div className="fields">{field("credit_limit","Hạn mức (VND)",false,"number")}{field("payment_term_days","Thời hạn (ngày)",false,"number")}</div>
    <h3>Ghi chú và trạng thái</h3>
    <textarea name="notes" aria-label="Ghi chú" defaultValue={item?.notes??""}/>
    <Footer active={item?.is_active}/>
  </form>;
}

export function Detail({data,item:d,edit}:{data:DirectoryData;item:Dealer;edit? :()=>void}){
  const rows=[
    ["Mã đại lý",d.code],["Trạng thái",status(d.is_active)],["Loại đại lý",typeLabel(d.dealer_type)],
    ["Nhóm",data.groups.find(g=>g.id===d.dealer_group_id)?.name],["Tên pháp lý",d.legal_name],["Mã số thuế",d.tax_code],
    ["Người liên hệ",d.contact_name],["Điện thoại",d.phone],["Email",d.email],["Địa chỉ",d.address],
    ["Phường, xã, đặc khu",d.ward],["Tỉnh, thành phố",provinceLabel(d.province)],["Nhân viên phụ trách",data.reps.find(r=>r.id===d.sales_rep_id)?.full_name],
    ["Hạn mức",d.credit_limit===null?null:d.credit_limit.toLocaleString("vi-VN")+" ₫"],
    ["Thời hạn thanh toán",d.payment_term_days===null?null:d.payment_term_days+" ngày"],["Ghi chú",d.notes],
    ["Ngày tạo",new Date(d.created_at).toLocaleString("vi-VN")],["Cập nhật",new Date(d.updated_at).toLocaleString("vi-VN")]
  ];
  return <>
    {isDemo(d)&&<p className="demo-note">Đây là dữ liệu minh họa. Vui lòng không liên hệ theo thông tin này.</p>}
    <dl className="fields">{rows.map(([k,v])=><div key={k}><dt>{k}</dt><dd className="whitespace-pre-line">{v||"—"}</dd></div>)}</dl>
    <div className="future">{["Lịch sử đơn hàng","Công nợ","Chính sách giá"].map(t=><div key={t}>{t}<small>Chưa có trong phiên bản này</small></div>)}</div>
    {edit&&<footer><Button className="primary" onClick={edit}><Pencil/>Chỉnh sửa</Button></footer>}
  </>;
}

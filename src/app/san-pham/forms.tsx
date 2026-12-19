import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { bucket, uploadImage, check, tree, type Product, type Brand, type Category, type CatalogData, type Save } from "./data";
import { GalleryEditor, saveGallery, Thumbnail, validateImage, type Entry } from "./gallery";

function get(form:FormData,name:string) {
  return String(form.get(name)??"").trim();
}

export function DirectoryForm({kind,item,categories,save}:{kind:"categories"|"brands";item?:Brand|Category;categories:Category[];save:Save}) {
  const oldPath=item&&("image_path" in item?item.image_path:item.logo_path);
  const [file,setFile]=useState<File|null>();
  const [reading,setReading]=useState(false);
  const [imageError,setImageError]=useState("");
  const [name,setName]=useState(item?.name??"");
  const [code,setCode]=useState(item?.code??"");
  const isBrand=kind==="brands";
  const excluded=new Set(item?[item.id,...tree(categories,item.id).map(c=>c.id)]:[]);
  return <form onSubmit={event=>{
    event.preventDefault();
    if(reading)return;
    const form=new FormData(event.currentTarget);
    void save(async()=>{
      const row={name:get(form,"name"),code:get(form,"code").toUpperCase(),description:get(form,"description"),is_active:form.has("is_active")};
      if(!row.name||!/^[A-Z0-9]{1,24}$/.test(row.code))throw Error("Vui lòng nhập tên và mã. Mã gồm 1–24 ký tự, chỉ dùng chữ cái A–Z và chữ số.");
      const id=item?.id??crypto.randomUUID();
      let path:string|null=null;
      if(file){
        try{path=id+"/"+await validateImage(file);}
        catch{throw Error("Chọn ảnh JPEG, PNG hoặc WebP hợp lệ, tối đa 5 MB.");}
        check((await uploadImage(path,file)).error);
      }
      const db=createClient();
      const category={...row,parent_id:get(form,"parent_id")||null,image_path:file===undefined?undefined:path};
      const brand={...row,logo_path:file===undefined?undefined:path};
      const request=isBrand
        ? item?db.from("brands").update(brand).eq("id",id):db.from("brands").insert({...brand,id})
        : item?db.from("categories").update(category).eq("id",id):db.from("categories").insert({...category,id});
      const result=await request.select("id").single();
      if(result.error && path && result.error.code){
        const cleanup=await bucket().remove([path]);
        if(cleanup.error)throw Error("Không thể lưu dữ liệu hoặc xóa ảnh vừa tải lên.");
      }
      check(result.error);
      if(file!==undefined && oldPath){
        const removed=await bucket().remove([oldPath]).catch(()=>null);
        if(!removed||removed.error)return "Đã lưu thay đổi nhưng chưa thể xóa ảnh cũ khỏi kho lưu trữ.";
      }
      return "Đã lưu "+row.name;
    });
  }}>
    <div className="directory-media">
      <Thumbnail path={file===undefined?oldPath:null} file={file??undefined}
        brand={isBrand?name||code||"TH":undefined} code={code.toUpperCase()}/>
      <div>
        <strong>{isBrand?"Logo thương hiệu":"Ảnh danh mục"}</strong>
        <p>JPEG, PNG, WebP · Tối đa 5 MB</p>
        {reading&&<p role="status">Đang kiểm tra ảnh…</p>}
        {imageError&&<p role="alert">{imageError}</p>}
        <div className="buttons">
          <label className="pick-image">{file||file===undefined&&oldPath?"Thay ảnh":"Chọn ảnh"}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only"
              disabled={reading} onChange={async e=>{
                const next=e.target.files?.[0];
                e.target.value="";
                if(!next)return;
                setReading(true);
                setImageError("");
                try{await validateImage(next);setFile(next);}
                catch{setImageError("Ảnh không hợp lệ. Chọn JPEG, PNG hoặc WebP tối đa 5 MB.");}
                finally{setReading(false);}
              }}/>
          </label>
          {(file||file===undefined&&oldPath)&&<button type="button" disabled={reading} onClick={()=>setFile(null)}>Gỡ ảnh</button>}
          {file!==undefined&&<button type="button" disabled={reading} onClick={()=>setFile(undefined)}>Hoàn tác</button>}
        </div>
      </div>
    </div>
    <div className="fields">
      <label>Mã *<input name="code" value={code} onChange={e=>setCode(e.target.value)} maxLength={24} className="uppercase" required/></label>
      <label>Tên *<input name="name" value={name} onChange={e=>setName(e.target.value)} required/></label>
      {kind==="categories"&&<label className="wide">Danh mục cha<select name="parent_id" defaultValue={item&&"parent_id" in item?item.parent_id??"":""}>
        <option value="">Không có</option>
        {tree(categories).filter(c=>!excluded.has(c.id)).map(c=><option key={c.id} value={c.id}>{"— ".repeat(c.depth)}{c.name}</option>)}
      </select></label>}
      <label className="wide">Mô tả<textarea name="description" defaultValue={item?.description}/></label>
    </div>
    <Footer active={item?.is_active} label="Đang hoạt động"/>
  </form>;
}

function Footer({active=true,label="Đang kinh doanh"}:{active?:boolean;label?:string}){
  return <footer><label><input type="checkbox" name="is_active" defaultChecked={active}/> {label}</label>
    <Button className="primary">Lưu thay đổi</Button></footer>;
}

export function ProductForm({data,item,save}:{data:CatalogData;item?:Product;save:Save}){
  const [manual,setManual]=useState(false);
  const [cat,setCat]=useState(item?.category_id??"");
  const [brand,setBrand]=useState(item?.brand_id??"");
  const [specs,setSpecs]=useState<string[][]>(()=>Object.entries(item?.specifications??{}).map(([k,v])=>[k,String(v)]));
  const old=data.images.filter(p=>p.product_id===item?.id);
  const [photos,setPhotos]=useState<Entry[]>(()=>old.map(p=>({path:p.object_path,primary:p.is_primary})));
  const category=data.categories.find(c=>c.id===cat);
  const maker=data.brands.find(b=>b.id===brand);
  const prefix=(data.categories.find(c=>c.id===cat)?.code??"DM")+"-"+(data.brands.find(b=>b.id===brand)?.code??"TH")+"-";
  const used=new Set(data.products.map(p=>p.sku));
  let seq=1;
  while(used.has(prefix+String(seq).padStart(5,"0")))seq++;
  const preview=prefix+String(seq).padStart(5,"0");

  return <form onSubmit={event=>{
    event.preventDefault();
    const form=new FormData(event.currentTarget);
    void save(async()=>{
      const sku=get(form,"sku");
      const values={name:get(form,"name"),category_id:cat,brand_id:brand,unit:get(form,"unit"),model:get(form,"model"),
        part_number:get(form,"part_number"),barcode:get(form,"barcode"),origin:get(form,"origin"),
        warranty_months:Number(get(form,"warranty_months")),description:get(form,"description"),
        specifications:Object.fromEntries(specs.map(([k,v])=>[k.trim(),v.trim()])),is_active:form.has("is_active")};
      if(!values.name||!values.unit||!cat||!brand||manual&&!sku)throw Error("Vui lòng điền đầy đủ các trường bắt buộc.");
      if(specs.some(([k,v])=>!k.trim()||!v.trim())||Object.keys(values.specifications).length!==specs.length)throw Error("Mỗi thông số cần có tên và giá trị. Tên thông số không được trùng nhau.");
      const db=createClient().from("products");
      const result=await (item?db.update(values).eq("id",item.id):db.insert({...values,sku:manual?sku:""})).select("id,sku").single();
      if(result.error){check(result.error);throw Error("Không lưu được sản phẩm.");}
      const warning=await saveGallery(result.data.id,photos,old).catch(()=>"Kết nối bị gián đoạn. Vui lòng kiểm tra lại ảnh sản phẩm.");
      return "Đã lưu "+result.data.sku+". "+(warning??"");
    });
  }}>
    <div className="fields">
      <label className="wide">Tên sản phẩm *<input name="name" defaultValue={item?.name} required/></label>
      <label>Danh mục *<select value={cat} onChange={e=>setCat(e.target.value)} required><option value="">Chọn danh mục</option>
        {tree(data.categories).map(c=><option key={c.id} value={c.id} disabled={!c.is_active&&c.id!==item?.category_id}>{"— ".repeat(c.depth)}{c.name} · {c.code}</option>)}
      </select></label>
      <label>Thương hiệu *<select value={brand} onChange={e=>setBrand(e.target.value)} required><option value="">Chọn thương hiệu</option>
        {data.brands.map(b=><option key={b.id} value={b.id} disabled={!b.is_active&&b.id!==item?.brand_id}>{b.name} · {b.code}</option>)}
      </select></label>
      {!item&&<label>Cấp SKU<select value={manual?"manual":"auto"} onChange={e=>setManual(e.target.value==="manual")}>
        <option value="auto">Tự động</option><option value="manual">Nhập thủ công</option>
      </select></label>}
      <label>{item?"SKU · Không thể sửa":manual?"SKU *":"SKU dự kiến · Xác định khi lưu"}
        {manual?<input key="manual" name="sku" required/>:<input key="fixed" readOnly value={item?.sku??preview}/>}</label>
      {([["model","Mã mẫu"],["part_number","Mã sản phẩm của hãng (P/N)"],["barcode","Mã vạch"],["unit","Đơn vị *"],["origin","Xuất xứ"]] as const).map(([key,label])=>
        <label key={key}>{label}<input name={key} defaultValue={item?.[key]??(key==="unit"?"Chiếc":"")} required={key==="unit"}/></label>)}
      <label>Bảo hành (tháng) *<input name="warranty_months" type="number" min={0} max={2147483647} required defaultValue={item?.warranty_months??0}/></label>
      <label className="wide">Mô tả<textarea name="description" defaultValue={item?.description}/></label>
    </div>
    {maker&&<div className="identity"><Thumbnail brand={maker.name} path={maker.logo_path}/>{maker.name}</div>}
    <h3>Thông số kỹ thuật</h3>
    {specs.map((pair,i)=><div key={i} className="spec-row">
      {pair.map((v,j)=><input key={j} placeholder={j?"Giá trị":"Tên thông số"} required value={v} onChange={e=>setSpecs(specs.map((p,k)=>i===k?p.map((s,l)=>j===l?e.target.value:s):p))}/>)}
      <button title="Xóa thông số" type="button" onClick={()=>setSpecs(specs.filter((_,k)=>i!==k))}><X size={17}/></button>
    </div>)}
    <Button type="button" variant="outline" onClick={()=>setSpecs([...specs,["",""]])}><Plus/>Thêm thông số</Button>
    <h3>Hình ảnh · Chọn biểu tượng ngôi sao để đặt ảnh chính</h3>
    {!photos.length&&<div className="identity mb-3"><Thumbnail path={category?.image_path} code={category?.code}/>Ảnh minh họa mặc định theo danh mục</div>}
    <GalleryEditor entries={photos} setEntries={setPhotos}/>
    <Footer active={item?.is_active}/>
  </form>;
}

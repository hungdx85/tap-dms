import { statusLabel, type CatalogData, type Draft, type Product } from "./data";

const headers=["SKU","Tên sản phẩm","Mã danh mục","Mã thương hiệu","Đơn vị","Bảo hành (tháng)","Model","Part number","Barcode","Xuất xứ","Mô tả","Thông số (JSON)","Trạng thái"];
export function sheet(data:CatalogData,products:Product[]) {
  return [headers,...products.map(p=>[
    p.sku,p.name,data.categories.find(c=>c.id===p.category_id)?.code??"",
    data.brands.find(b=>b.id===p.brand_id)?.code??"",p.unit,p.warranty_months,p.model,
    p.part_number,p.barcode,p.origin,p.description,JSON.stringify(p.specifications),statusLabel(p.is_active)
  ])];
}
export async function download(data:CatalogData,products?:Product[]) {
  const {default:write}=await import("write-excel-file/browser");
  await write(sheet(data,products??[]),{
    columns:headers.map((_,i)=>({width:[24,42,20,22,15,22,26,22,22,18,52,55,24][i]}))
  }).toFile(products?"TAP-san-pham.xlsx":"TAP-mau-nhap.xlsx");
}

export function validate(rows:unknown[][],data:CatalogData) {
  if(!rows.length || headers.some((h,i)=>h!==rows[0][i])) throw Error("Sai tiêu đề cột. Hãy dùng tệp mẫu của TAP.");
  if(rows.length>501) throw Error("Mỗi lần chỉ nhập tối đa 500 dòng.");
  const existing=new Set(data.products.map(p=>p.sku));
  const counts=new Map<string,number>();
  for(const row of rows.slice(1)){
    const sku=String(row[0]??"").trim();
    counts.set(sku,(counts.get(sku)??0)+1);
  }
  const result=rows.slice(1).flatMap((row,i)=>{
    if(!row.some(v=>String(v??"").trim()))return [];
    const [sku,name,cat,brand,unit,months,model,part_number,barcode,origin,description,json,status]=
      headers.map((_,index)=>String(row[index]??"").trim());
    const category_id=data.categories.find(c=>c.code===cat.toUpperCase())?.id;
    const brand_id=data.brands.find(b=>b.code===brand.toUpperCase())?.id;
    const errors:string[]=[];
    if(!sku||!name||!unit)errors.push("Thiếu SKU, tên hoặc đơn vị");
    if(typeof row[0]!=="string"||row[8]!=null&&typeof row[8]!=="string")errors.push("Đặt SKU và Barcode ở định dạng văn bản");
    if(existing.has(sku))errors.push("SKU đã tồn tại");
    if((counts.get(sku)??0)>1)errors.push("SKU trùng trong tệp");
    if(!category_id)errors.push("Sai mã danh mục");
    if(!brand_id)errors.push("Sai mã thương hiệu");
    if(months&&(!/^\d+$/.test(months)||Number(months)>2147483647))errors.push("Bảo hành phải là số nguyên không âm");
    if(status&&![statusLabel(true),statusLabel(false)].includes(status))errors.push("Trạng thái không hợp lệ");
    let specifications:Record<string,string>={};
    try {
      const obj=JSON.parse(json||"{}");
      if(!obj||typeof obj!=="object"||Array.isArray(obj)||Object.entries(obj).some(([k,v])=>!k.trim()||typeof v!=="string"||!v.trim()))throw Error();
      specifications=obj;
    }catch{errors.push("Thông số cần là JSON gồm cặp tên và giá trị văn bản");}
    const product:Draft={sku,name,unit,model,part_number,barcode,origin,description,specifications,
      warranty_months:Number(months),category_id:category_id??"",brand_id:brand_id??"",is_active:status!==statusLabel(false)};
    return [{row:i+2,product,errors}];
  });
  if(!result.length)throw Error("Tệp không có sản phẩm.");
  return result;
}

export async function read(file:File,data:CatalogData){
  if(!/\.xlsx$/i.test(file.name)||file.size>3*1024*1024)throw Error("Chọn tệp .xlsx tối đa 3 MB.");
  const {readSheet}=await import("read-excel-file/browser");
  const rows=await readSheet(file).catch(()=>{throw Error("Không đọc được tệp Excel.");});
  return validate(rows,data);
}

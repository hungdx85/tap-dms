import { type Data,type List,type Tier } from "./data";

const headers=["Mã bảng","Tên bảng","Phạm vi","Mã đối tượng","Từ ngày","Đến ngày","Hoạt động","SKU","SL tối thiểu","Đơn giá VND","Ghi chú"];
export function sheet(data:Data,lists:List[]){
  return [headers,...lists.flatMap(l=>data.tiers.filter(t=>t.price_list_id===l.id).map(t=>[
    l.code,l.name,l.scope_type,data.dealers.find(d=>d.id===l.dealer_id)?.code??data.groups.find(g=>g.id===l.dealer_group_id)?.code??"",
    l.valid_from,l.valid_until??"",l.is_active?"1":"0",data.products.find(p=>p.id===t.product_id)?.sku??"",t.min_quantity,t.unit_price,l.notes??""
  ].map(x=>typeof x==="string"&&/^\s*['=+@-]/.test(x)?"'"+x:x)))];
}
export async function download(data:Data,lists?:List[]){
  const {default:write}=await import("write-excel-file/browser");
  await write(sheet(data,lists??[]),{columns:headers.map(()=>({width:25}))}).toFile(lists?"TAP-bang-gia.xlsx":"TAP-mau-gia.xlsx");
}
export function parse(rows:unknown[][],data:Data){
  if(!rows.length||headers.some((x,i)=>x!==rows[0][i])||rows.length<2||rows.length>501)throw Error("Vui lòng dùng đúng tệp mẫu và nhập từ 1 đến 500 dòng.");
  const lists=new Map<string,{code:string;name:string;scope_type:string;target:string|null;valid_from:string;valid_until:string|null;notes:string;is_active:boolean;items:Tier[]}>();
  const errors:string[]=[];
  const validDate=(s:string)=>/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().startsWith(s);
  rows.slice(1).forEach((row,i)=>{
    const [key,name,scope_type,buyer,valid_from,end,active,sku,min,price,notes]=headers.map((_,j)=>String(row[j]??"").trim().replace(/^'(?=['=+@-])/,""));
    const code=key.toUpperCase();
    const target=(scope_type==="dealer"?data.dealers:data.groups).find(x=>x.code===buyer&&x.is_active)?.id??null;
    const product=data.products.find(p=>p.sku===sku&&p.is_active);
    function fail(msg:string){errors.push("Dòng "+(i+2)+" · "+msg)}
    if(!code||!name||data.lists.some(l=>l.code===code))return fail("Vui lòng nhập đủ mã và tên bảng giá. Mã bảng giá không được trùng với mã đã có.");
    if(!["standard","dealer","dealer_group"].includes(scope_type)||(scope_type==="standard"?!!buyer:!target))return fail("Phạm vi hoặc mã đối tượng không hợp lệ.");
    if(!validDate(valid_from)||(end&&(!validDate(end)||end<valid_from))||!["0","1"].includes(active))return fail("Thời hạn hoặc trạng thái không hợp lệ.");
    if(!product||typeof row[7]!=="string"||!/^\d+$/.test(min)||+min<1||+min>2147483647||!/^\d{1,15}$/.test(price))return fail("SKU, số lượng hoặc đơn giá không hợp lệ.");
    const meta={code,name,scope_type,target,valid_from,valid_until:end||null,is_active:active==="1",notes};
    const list=lists.get(code)??{...meta,items:[] as Tier[]};
    if(JSON.stringify({...list,items:[]})!==JSON.stringify({...meta,items:[]}))return fail("Các dòng có cùng mã bảng giá phải có thông tin thống nhất.");
    if(list.items.some(t=>t.product_id===product.id&&t.min_quantity===+min))return fail("Trùng mức giá.");
    list.items.push({product_id:product.id,min_quantity:+min,unit_price:+price});
    lists.set(code,list);
  });
  return {lists:[...lists.values()],errors};
}
export async function read(file:File,data:Data){
  if(!/\.xlsx$/i.test(file.name)||file.size>3145728)throw Error("Chọn tệp .xlsx tối đa 3 MB.");
  const {readSheet}=await import("read-excel-file/browser");
  return parse(await readSheet(file),data);
}

import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, ImagePlus, Star, Trash2, Laptop, Printer, Monitor, Cpu, Mouse, Keyboard, HardDrive, PcCase, Package, MonitorCog, Boxes, PrinterCheck, Cable } from "lucide-react";
import { bucket, uploadImage, check, type Photo } from "./data";
import { createClient } from "@/lib/supabase/client";

export type Entry={path:string;file?:File;primary:boolean};
const types:Record<string,string>={"image/jpeg":"jpg","image/png":"png","image/webp":"webp"};


export async function validateImage(file:File){
  if(!types[file.type]||file.size>5242880)throw Error();
  const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer());
  const head=String.fromCharCode(...bytes);
  const valid=file.type==="image/png"?head.startsWith("\x89PNG"):file.type==="image/webp"?head.startsWith("RIFF")&&head.endsWith("WEBP"):head.startsWith("\xff\xd8\xff");
  if(!valid)throw Error();
  const bitmap=await createImageBitmap(file);
  bitmap.close();
  return crypto.randomUUID()+"."+types[file.type];
}

export function illustrative(path?:string|null) {
  return !path || path.endsWith("/de000003-0000-4000-8000-000000000001.webp");
}

type ThumbProps={
  path?:string|null;
  fallback?:string|null;
  code?:string;
  file?:File;
  brand?:string;
};

export function Thumbnail(props:ThumbProps) {
  return <Asset key={[props.path,props.fallback,props.file?.name,props.file?.lastModified].join(":")} {...props}/>;
}

// Coalesce only the current render. Drop the queue before sending the request.
type Resolve=(url:string|null)=>void;
const pending=new Map<string,Map<string,Resolve[]>>();
function thumbnail(path:string){
  const version=document.querySelector<HTMLElement>("[data-preview]")?.dataset.preview;
  if(!version)return null;
  return new Promise<string|null>(resolve=>{
    const batch=pending.get(version)??new Map<string,Resolve[]>();
    if(!batch.size){
      pending.set(version,batch);
      queueMicrotask(()=>{
        pending.delete(version);
        const paths=[...batch.keys()];
        for(let i=0;i<paths.length;i+=30)void sign(paths.slice(i,i+30),version,batch);
      });
    }
    batch.set(path,[...(batch.get(path)??[]),resolve]);
  });
}

async function sign(paths:string[],version:string,batch:Map<string,Resolve[]>){
  let urls:(string|null)[]=[];
  try{
    const res=await fetch("/auth/thumbnails",{
      method:"POST",cache:"no-store",body:JSON.stringify({paths}),
      headers:{"content-type":"application/json","x-tap-version":version}
    });
    if(res.headers.has("x-tap-expired"))location.reload();
    if(res.ok)urls=await res.json();
  }catch{ /* Use the category fallback on network failure. */ }
  paths.forEach((path,i)=>batch.get(path)?.forEach(resolve=>resolve(urls[i]??null)));
}

function Asset({path,fallback,code,file,brand}:ThumbProps) {
  const [source,setSource]=useState<{url:string;demo:boolean}>();
  useEffect(()=>{
    if(file){
      const reader=new FileReader();
      reader.onload=()=>setSource({url:String(reader.result),demo:false});
      reader.readAsDataURL(file);
      return ()=>reader.abort();
    }
    if(!path&&!fallback)return;
    let live=true;
    async function refresh(){
      for(const objectPath of [path,fallback]){
        if(!objectPath||!live)continue;
        try {
          const url=await thumbnail(objectPath);
          if(!live||!url)continue;
          const image=new Image();
          image.src=url;
          await image.decode();
          if(live)setSource({url:image.src,demo:objectPath!==path||illustrative(objectPath)});
          return;
        }catch{continue;}
      }
      if(live)setSource(undefined);
    }
    void refresh();
    const timer=setInterval(refresh,540000);
    return ()=>{live=false;clearInterval(timer);};
  },[path,file,fallback]);
  const icons:Record<string,typeof Laptop>={IT:MonitorCog,OFF:PrinterCheck,COM:Boxes,ACC:Cable,LAP:Laptop,MON:Monitor,PC:PcCase,PRN:Printer,SSD:HardDrive,RAM:Cpu,MOU:Mouse,KEY:Keyboard};
  const Icon=icons[code??""]??Package;
  const label=brand||((source?.demo??illustrative(path))&&!file?"Ảnh minh họa theo danh mục":"Ảnh đã tải lên");
  return <span role="img" aria-label={label} title={label}
    className={"thumb "+(brand?"brand-mark":code??"")}
    style={source?{backgroundImage:"url("+JSON.stringify(source.url)+")"}:undefined}>
    {!source&&(brand?brand.slice(0,2).toUpperCase():<Icon/>)}
  </span>;
}

export function GalleryEditor({entries,setEntries}:{entries:Entry[];setEntries:(items:Entry[])=>void}) {
  const [error,setError]=useState("");
  const [reading,setReading]=useState(false);
  async function add(files:File[]){
    setError("");
    if(files.length+entries.length>10)return setError("Tối đa 10 ảnh.");
    setReading(true);
    try {
      const added:Entry[]=[];
      for(const file of files){
        added.push({path:await validateImage(file),file,primary:!entries.length&&!added.length});
      }
      setEntries([...entries,...added]);
    } catch {setError("Ảnh không hợp lệ. Chọn JPEG, PNG hoặc WebP tối đa 5 MB mỗi ảnh.");}
    finally {setReading(false);}
  }
  function move(i:number,j:number){
    const list=[...entries];
    [list[i],list[j]]=[list[j],list[i]];
    setEntries(list);
  }
  return <fieldset disabled={reading}>
    <label className="drop"><ImagePlus size={20}/>{reading?"Đang đọc…":"Chọn ảnh · JPG, PNG, WebP · 5 MB/ảnh"}
      <input type="file" multiple accept="image/png,image/jpeg,image/webp" onChange={e=>{void add(Array.from(e.target.files??[]));e.target.value=""}}/>
    </label>
    {error&&<p role="alert">{error}</p>}
    <div className="photos">{entries.map((e,i)=><div key={e.path}>
      <Thumbnail path={e.path} file={e.file}/>
      {!e.file&&illustrative(e.path)&&<small>Ảnh minh họa</small>}
      <div className="flex justify-between">
        <button type="button" title="Ảnh chính" aria-pressed={e.primary} onClick={()=>setEntries(entries.map(x=>({...x,primary:x.path===e.path})))}><Star size={17} fill={e.primary?"#fbbf24":"none"}/></button>
        <button type="button" title="Sang trái" disabled={!i} onClick={()=>move(i,i-1)}><ArrowLeft size={16}/></button>
        <button type="button" title="Sang phải" disabled={i===entries.length-1} onClick={()=>move(i,i+1)}><ArrowRight size={16}/></button>
        <button type="button" title="Gỡ ảnh" onClick={()=>{
          const list=entries.filter(x=>x!==e);
          if(e.primary&&list.length)list[0]={...list[0],primary:true};
          setEntries(list);
        }}><Trash2 size={16}/></button>
      </div>
    </div>)}</div>
  </fieldset>;
}

export async function saveGallery(id:string,entries:Entry[],old:Photo[]) {
  const paths=entries.map(e=>e.file?id+"/"+e.path:e.path);
  const cover=paths[entries.findIndex(e=>e.primary)]??paths[0]??"";
  if(paths.length===old.length&&old.every((p,i)=>p.object_path===paths[i]&&p.is_primary===(p.object_path===cover)))return;
  const uploaded:string[]=[];
  try {
    for(const [i,entry] of entries.entries()){
      if(!entry.file)continue;
      const {error}=await uploadImage(paths[i],entry.file);
      if(error)throw Error("Không tải được ảnh.");
      uploaded.push(paths[i]);
    }
    const {error}=await createClient().rpc("save_product_gallery",{item:id,paths,cover});
    if(error && !error.code) return "Chưa thể xác nhận ảnh đã lưu. Vui lòng kiểm tra danh sách ảnh trước khi thử lại.";
    check(error);
  }catch {
    if(uploaded.length && (await bucket().remove(uploaded)).error)return "Không thể lưu hoặc xóa ảnh. Vui lòng kiểm tra kho lưu trữ.";
    return "Không thể lưu ảnh. Chọn “Chỉnh sửa” để thử lại.";
  }
  const removed=old.map(p=>p.object_path).filter(p=>!paths.includes(p));
  if(removed.length && (await bucket().remove(removed)).error)return "Đã lưu ảnh mới nhưng chưa thể xóa hết ảnh cũ.";
}

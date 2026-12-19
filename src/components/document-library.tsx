"use client";

import { useState } from "react";
import { Dialog } from "radix-ui";
import { ArrowUpRight, BookOpen, Download, Eye, FileText, Maximize2, Minimize2, X } from "lucide-react";
import type { DocumentInfo } from "@/lib/documents";
import "./documents.css";

type Props={area:"office"|"portal";documents:DocumentInfo[]};

export function DocumentLibrary({area,documents}:Props) {
  const [selected,setSelected]=useState<DocumentInfo|null>(null);
  const [expanded,setExpanded]=useState(false);
  const url=(doc:DocumentInfo)=>"/auth/documents/"+area+"/"+doc.id;
  return <section className="doc-library">
    <div className="doc-heading">
      <div><h1>{area==="portal"?"Hướng dẫn sử dụng":"Trợ giúp & Tài liệu"}</h1>
        <p>Chọn tài liệu để đọc trực tuyến hoặc lưu bản PDF về thiết bị.</p></div>
      <span><BookOpen size={17}/>{documents.length} tài liệu</span>
    </div>
    <Dialog.Root open={!!selected} onOpenChange={open=>{if(!open){setSelected(null);setExpanded(false)}}}>
      <div className="doc-list">
        {documents.map(doc=><article key={doc.id}>
          <div className="doc-symbol"><FileText size={23}/></div>
          <div className="doc-text">
            <span>{doc.id} · PDF · {doc.pages} trang</span>
            <h2>{doc.title}</h2><p>{doc.description}</p>
          </div>
          <div className="doc-actions">
            <button type="button" className="doc-view" aria-label={"Xem tài liệu "+doc.title} onClick={()=>setSelected(doc)}><Eye/>Xem tài liệu</button>
            <a className="doc-mobile" href={url(doc)} target="_blank" rel="noopener noreferrer" aria-label={"Xem tài liệu "+doc.title}><ArrowUpRight/>Xem tài liệu</a>
            <a href={url(doc)+"?download=1"} download aria-label={"Tải xuống "+doc.title}><Download/>Tải xuống</a>
          </div>
        </article>)}
      </div>
      {selected&&<Dialog.Portal>
        <Dialog.Overlay className="doc-overlay"/>
        <Dialog.Content className={"doc-reader"+(expanded?" expanded":"")} aria-describedby={undefined}>
          <div className="doc-toolbar">
            <Dialog.Title>{selected.title}</Dialog.Title>
            <div className="doc-actions">
              <a href={url(selected)} target="_blank" rel="noopener noreferrer" aria-label="Mở toàn màn hình trong tab mới" title="Mở tab mới"><ArrowUpRight/></a>
              <a href={url(selected)+"?download=1"} download aria-label="Tải xuống" title="Tải xuống"><Download/></a>
              <button type="button" onClick={()=>setExpanded(v=>!v)} aria-label={expanded?"Thu nhỏ":"Mở toàn màn hình"} title={expanded?"Thu nhỏ":"Mở toàn màn hình"}>{expanded?<Minimize2/>:<Maximize2/>}</button>
              <Dialog.Close aria-label="Đóng" title="Đóng"><X/></Dialog.Close>
            </div>
          </div>
          <iframe title={selected.title} src={url(selected)}/>
        </Dialog.Content>
      </Dialog.Portal>}
    </Dialog.Root>
  </section>;
}

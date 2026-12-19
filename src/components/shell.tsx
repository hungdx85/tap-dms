"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import Link from "./navigation-link";
import { usePathname } from "next/navigation";
import { NavigationFeedback } from "./navigation-loading";
import { Dialog } from "radix-ui";
import { BookOpen, FileText, ChartNoAxesCombined, ChevronRight, LayoutDashboard, Menu, Package, PanelLeft, Settings, ShoppingCart, Store, Tags, Warehouse, X } from "lucide-react";
import { modules } from "@/lib/modules";
import { Accounts } from "./accounts";
import { canVisit, type Preview } from "@/lib/preview";
import { Brand } from "./brand";
import { company } from "@/lib/company";

const icons = [LayoutDashboard, Package, Store, Tags, FileText, ShoppingCart, Warehouse, ChartNoAxesCombined, Settings, BookOpen];

function Navigation({ active, role }: { active: string; role:Preview["role"] }) {
  return <>
    <Brand/>
    <nav aria-label="Điều hướng chính">
      {modules.map(({path,name},index)=>{
        if(!canVisit(path,role))return null;
        const Icon = icons[index];
        return <div key={path}>
          {(index === 0 || index === 1 || index === 7) && <p>{index === 0 ? "Không gian làm việc" : index === 1 ? "Kinh doanh" : "Hệ thống"}</p>}
          <Link href={path} aria-current={active===path?"page":undefined} title={name} aria-label={name}><Icon size={19}/><span>{name}</span></Link>
        </div>;
      })}
    </nav>
    <div className="side-footer" title={company.address}><i/><span>{company.name}<br/>Môi trường thử nghiệm</span></div>
  </>;
}

const Version = createContext("");

export function OfficePage({version,children}:{version:string;children:ReactNode}) {
  const current=useContext(Version);
  useEffect(()=>{
    if(version!==current){
      document.documentElement.dataset.sessionChange="";
      window.location.reload();
    }
  },[version,current]);
  return version===current?children:null;
}

export function Shell({preview,children}:{preview:Preview;children:ReactNode}) {
  const active=usePathname();
  const [compact,setCompact]=useState(false);
  const nav = <Navigation active={active} role={preview.role}/>;
  return <div data-preview={preview.version} className={"workspace"+(compact?" compact":"")}>
    <aside className="side desktop">{nav}</aside>
    <div className="min-w-0">
      <header className="topbar">
        <button className="desktop" aria-label={compact?"Mở rộng thanh bên":"Thu gọn thanh bên"} onClick={()=>setCompact(!compact)}><PanelLeft size={20}/></button>
        <Dialog.Root key={active}>
          <Dialog.Trigger className="mobile" aria-label="Mở điều hướng"><Menu size={22}/></Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-40 bg-slate-950/50"/>
            <Dialog.Content aria-describedby={undefined} className="side fixed inset-y-0 left-0 z-50 w-64">
              <Dialog.Title className="sr-only">Điều hướng</Dialog.Title>
              <Dialog.Close className="absolute top-6 right-4" aria-label="Đóng"><X size={20}/></Dialog.Close>
              {nav}
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
        <nav aria-label="Đường dẫn" className="crumb"><Link href="/">Trang chủ</Link><ChevronRight size={14}/><strong>{modules.find(m=>m.path===active)?.name}</strong></nav>
        <Accounts preview={preview}/>
      </header>
      <main className="content">
        <NavigationFeedback/>
        <Version.Provider value={preview.version}>{children}</Version.Provider>
      </main>
    </div>
  </div>;
}

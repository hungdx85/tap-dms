"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Dialog, DropdownMenu } from "radix-ui";
import { ChartNoAxesCombined, ChevronDown, ChevronRight, CircleUserRound, LayoutDashboard, LogOut, Menu, Package, PanelLeft, Settings, ShoppingCart, Store, Tags, Warehouse, X } from "lucide-react";
import { modules } from "@/lib/modules";
import { Brand } from "./brand";
import { company } from "@/lib/company";

const icons = [LayoutDashboard, Package, Store, Tags, ShoppingCart, Warehouse, ChartNoAxesCombined, Settings];

function Navigation({ active }: { active: string }) {
  return <>
    <Brand/>
    <nav aria-label="Điều hướng chính">
      {modules.map(({path,name},index)=>{
        const Icon = icons[index];
        return <div key={path}>
          {(index === 0 || index === 1 || index === 6) && <p>{index === 0 ? "Không gian làm việc" : index === 1 ? "Kinh doanh" : "Hệ thống"}</p>}
          <Link href={path} aria-current={active===path?"page":undefined} title={name} aria-label={name}><Icon size={19}/><span>{name}</span></Link>
        </div>;
      })}
    </nav>
    <div className="side-footer" title={company.address}><i/><span>{company.name}<br/>Môi trường thử nghiệm</span></div>
  </>;
}

function Account({email}: {email:string}) {
  const [busy,setBusy]=useState(false);
  const [failed,setFailed]=useState(false);
  async function logout(){
    setBusy(true);
    setFailed(false);
    try {
      const res=await fetch("/auth/logout",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"});
      if(res.ok && (await res.json()).ok) {
        window.location.replace("/login");
        return;
      }
    } catch { /* Show a retry message below. */ }
    setFailed(true);
    setBusy(false);
  }
  return <DropdownMenu.Root>
    <DropdownMenu.Trigger disabled={busy} className="account" aria-label="Tài khoản">
      <span className="avatar">{email.slice(0,2).toUpperCase()}</span>
      <span className="hidden max-w-44 truncate sm:block">{busy?"Đang đăng xuất…":email.split("@")[0]}</span><ChevronDown size={15}/>
    </DropdownMenu.Trigger>
    <DropdownMenu.Portal><DropdownMenu.Content align="end" sideOffset={10} className="account-panel">
      <DropdownMenu.Label className="flex items-center gap-2 p-2"><CircleUserRound size={18}/><span className="truncate">{email}</span></DropdownMenu.Label>
      <DropdownMenu.Separator className="my-2 h-px bg-slate-100"/>
      <DropdownMenu.Item onSelect={logout} className="flex cursor-pointer items-center gap-2 rounded-md p-2 text-red-600 outline-none focus:bg-red-50"><LogOut size={16}/>Đăng xuất</DropdownMenu.Item>
    </DropdownMenu.Content></DropdownMenu.Portal>
    {failed && <button role="alert" className="absolute top-16 right-4 rounded-lg bg-red-50 p-3 text-red-700" onClick={logout}>Đăng xuất thất bại. Thử lại</button>}
  </DropdownMenu.Root>;
}

export function Shell({active,email,children}:{active:string;email:string;children:ReactNode}) {
  const [compact,setCompact]=useState(false);
  const nav = <Navigation active={active}/>;
  return <div className={"workspace"+(compact?" compact":"")}>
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
        <Account email={email}/>
      </header>
      <main className="content">{children}</main>
    </div>
  </div>;
}

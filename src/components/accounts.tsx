"use client";

import { useEffect, useState } from "react";
import { Dialog, DropdownMenu } from "radix-ui";
import { Check, ChevronDown, LogOut, UserPlus, X } from "lucide-react";
import LoginForm from "@/app/login/form";
import { accountAction } from "@/lib/account-action";
import { roles, type Account, type Preview } from "@/lib/preview";

const displayNames = { admin: "Quản trị viên", manager: "Quản lý", sales: "Nhân viên" };

function accountName({name, role}: Account) {
  return name === roles[role] + " TAP" ? displayNames[role] : name;
}

export function Accounts({preview}:{preview:Preview}) {
  const [adding,setAdding]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const { version, accounts, id, role } = preview;
  const name = accountName(preview);
  useEffect(()=>{
    let live=true;
    const channel=new BroadcastChannel("tap-accounts");
    function reload(){
      document.documentElement.dataset.sessionChange="";
      window.location.reload();
    }
    channel.onmessage=reload;
    async function validate(){
      if(document.hidden) return;
      try {
        const res=await fetch("/auth/status",{method:"POST",cache:"no-store",
          headers:{"Content-Type":"application/json","x-tap-version":version}});
        if(live && res.headers.has("x-tap-expired")) reload();
      } catch { /* Retry on focus. Data requests independently verify the active session. */ }
    }
    function restored(event:PageTransitionEvent){if(event.persisted)reload()}
    const timer=setInterval(validate,60000);
    document.addEventListener("visibilitychange",validate);
    window.addEventListener("pageshow",restored);
    void validate();
    return ()=>{
      live=false;
      clearInterval(timer);
      channel.close();
      document.removeEventListener("visibilitychange",validate);
      window.removeEventListener("pageshow",restored);
    };
  },[version]);
  async function change(action:string,target?:string){
    setBusy(true);
    try { setError(await accountAction(action,version,{id:target}) || ""); }
    catch { setError("Không thể kết nối. Vui lòng thử lại."); }
    finally { setBusy(false); }
  }
  const row="flex cursor-pointer items-center gap-2 rounded-md p-2 text-sm outline-none focus:bg-slate-100";
  return <>
    <DropdownMenu.Root>
      <DropdownMenu.Trigger disabled={busy} className="account" aria-label={"Tài khoản "+name}>
        <span className="avatar">{displayNames[role].split(" ").map(w=>w[0]).join("").toUpperCase()}</span>
        <span className="hidden max-w-44 text-left sm:block"><strong className="block truncate">{name}</strong>
          {name!==displayNames[role]&&<small className="block text-slate-500">{displayNames[role]}</small>}</span><ChevronDown size={15}/>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal><DropdownMenu.Content align="end" sideOffset={10} className="account-panel">
        <DropdownMenu.Label className="p-2 text-xs font-semibold text-slate-500">Tài khoản trên thiết bị</DropdownMenu.Label>
        {accounts.map(a=><div className="flex items-center" key={a.id}>
          <DropdownMenu.Item disabled={a.id===id} onSelect={()=>change("switch",a.id)}
            className={row+" min-w-0 flex-1 "+(a.id===id?"bg-blue-50 text-blue-700":"")}>
            <span className="min-w-0 flex-1"><strong className="block truncate">{accountName(a)}</strong>
              <small className="block truncate">{accountName(a)!==displayNames[a.role]&&displayNames[a.role]+" · "}{a.email}</small></span>
            {a.id===id&&<Check size={16} aria-label="Đang dùng"/>}
          </DropdownMenu.Item>
          {a.id!==id&&<DropdownMenu.Item className={row} aria-label={"Gỡ "+accountName(a)} title="Gỡ tài khoản khỏi thiết bị" onSelect={()=>change("remove",a.id)}><X size={16}/></DropdownMenu.Item>}
        </div>)}
        {accounts.length<3&&<DropdownMenu.Item className={row+" text-blue-700"} onSelect={()=>setAdding(true)}><UserPlus size={16}/>Thêm tài khoản</DropdownMenu.Item>}
        <DropdownMenu.Separator className="my-2 h-px bg-slate-100"/>
        <DropdownMenu.Item className={row} onSelect={()=>change("logout")}><LogOut size={16}/>Đăng xuất tài khoản này</DropdownMenu.Item>
        <DropdownMenu.Item className={row+" text-red-600"} onSelect={()=>change("logout-all")}><LogOut size={16}/>Đăng xuất tất cả tài khoản</DropdownMenu.Item>
      </DropdownMenu.Content></DropdownMenu.Portal>
    </DropdownMenu.Root>
    {error&&<button role="alert" className="absolute top-16 right-4 z-50 rounded-lg bg-red-50 p-3 text-red-700" onClick={()=>setError("")}>{error}</button>}
    <Dialog.Root open={adding} onOpenChange={setAdding}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/40"/>
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 w-[min(92vw,420px)] -translate-1/2 rounded-xl bg-white p-6 shadow-xl">
          <Dialog.Title className="text-xl font-bold">Thêm tài khoản</Dialog.Title>
          <Dialog.Description className="mt-2 mb-6 text-sm text-slate-500">Chỉ thêm tài khoản trên thiết bị bạn tin cậy. Sau khi đăng nhập, tất cả các thẻ TAP DMS sẽ chuyển sang tài khoản mới.</Dialog.Description>
          <Dialog.Close aria-label="Đóng" className="absolute top-5 right-5"><X size={18}/></Dialog.Close>
          <LoginForm denied={false} version={version}/>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  </>;
}

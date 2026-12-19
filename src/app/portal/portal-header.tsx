"use client";

import { createContext, useContext, useEffect, useLayoutEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { BookOpen, Box, CircleUserRound, PackageCheck, ShoppingCart } from "lucide-react";
import { Brand } from "@/components/brand";
import Link from "@/components/navigation-link";
import { NavigationFeedback } from "@/components/navigation-loading";

type Summary={code:string;count:number};
const HeaderContext=createContext<(summary:Summary|null)=>void>(()=>{});

// Display identity and cart only while the verified Shop is visible.
export function usePortalHeader(code:string,count:number) {
  const update=useContext(HeaderContext);
  useLayoutEffect(()=>{
    update({code,count});
    return ()=>update(null);
  },[code,count,update]);
}

export function PortalFrame({children}:{children:React.ReactNode}) {
  const page=usePathname().split("/")[2]||"san-pham";
  const [summary,setSummary]=useState<Summary|null>(null);
  useEffect(()=>{
    const channel=new BroadcastChannel("tap-dealer");
    channel.onmessage=()=>{
      document.documentElement.dataset.sessionChange="";
      location.reload();
    };
    return ()=>channel.close();
  },[]);
  return <HeaderContext.Provider value={setSummary}>
    <header><nav aria-label="Điều hướng đại lý">
      <Link prefetch={false} href="/portal"><Brand/></Link>
      <Link prefetch={false} href="/portal/san-pham" aria-current={page==="san-pham"}><Box/>Sản phẩm</Link>
      <Link prefetch={false} href="/portal/don-hang" aria-current={page==="don-hang"}><PackageCheck/>Đơn hàng</Link>
      <Link prefetch={false} href="/portal/gio-hang" aria-current={page==="gio-hang"||page==="dat-hang"}><ShoppingCart/>Giỏ ({summary?.count??"–"})</Link>
      <Link prefetch={false} href="/portal/huong-dan" aria-current={page==="huong-dan"}><BookOpen/>Hướng dẫn sử dụng</Link>
      <Link prefetch={false} href="/portal/tai-khoan" aria-current={page==="tai-khoan"}><CircleUserRound/>{summary?.code??"Tài khoản"}</Link>
    </nav></header>
    <NavigationFeedback/>
    {children}
  </HeaderContext.Provider>;
}

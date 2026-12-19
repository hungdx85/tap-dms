"use client";
import {leavePortal} from "../leave";
import {useState} from "react";
import {Brand} from "@/components/brand";
import {company} from "@/lib/company";

export default function Login(){
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  return <main className="dealer-login"><form className="sheet" onSubmit={async e=>{
    e.preventDefault();setBusy(true);setError("");
    try{
      const res=await fetch("/auth/portal/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(Object.fromEntries(new FormData(e.currentTarget)))});
      if(res.ok){leavePortal("/portal",true);return;}
      setError((await res.json()).message);
    }catch{setError("Kiểm tra kết nối và thử lại.");}
    setBusy(false);
  }}>
    <Brand/><h1>Cổng đại lý</h1><p>Đăng nhập bằng tài khoản TAP cấp.</p>
    <label>Email<input name="email" type="email" autoComplete="username" required/></label>
    <label>Mật khẩu<input name="password" type="password" autoComplete="current-password" required/></label>
    {error&&<p role="alert">{error}</p>}
    <button disabled={busy} className="buy">{busy?"Đang xác minh…":"Đăng nhập"}</button>
    <small>{company.name} · {company.phone}</small>
  </form></main>;
}

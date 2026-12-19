"use client";

import { useState } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export default function LoginForm({ denied }: { denied: boolean }) {
  const [visible,setVisible] = useState(false);
  const [pending,setPending] = useState(false);
  const [error,setError] = useState(denied ? "Tài khoản chưa được cấp quyền xem thử." : "");
  return <form method="post" onSubmit={async event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    setPending(true);
    try {
      const result = await fetch("/auth/login", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(form)),
      });
      const data = await result.json();
      if (result.ok && data.ok) {
        window.location.replace("/");
        return;
      }
      setError(data.message ?? "Đăng nhập không thành công.");
    } catch {
      setError("Không thể kết nối. Vui lòng thử lại.");
    }
    setPending(false);
  }}>
    <Label htmlFor="email">Email</Label>
    <div className="field"><Mail/><Input id="email" name="email" type="email" autoComplete="username" required placeholder="Nhập địa chỉ email"/></div>
    <Label htmlFor="password">Mật khẩu</Label>
    <div className="field"><LockKeyhole/><Input id="password" name="password" type={visible ? "text" : "password"} autoComplete="current-password" required placeholder="Nhập mật khẩu"/>
      <button type="button" aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"} onClick={()=>setVisible(!visible)}>{visible ? <EyeOff size={18}/> : <Eye size={18}/>}</button>
    </div>
    {error && <p role="alert" className="mb-4 text-sm text-red-600">{error}</p>}
    <Button disabled={pending} className="h-12 w-full bg-blue-600 text-[15px] hover:bg-blue-700">{pending ? "Đang đăng nhập…" : "Đăng nhập"}<ArrowRight/></Button>
  </form>;
}

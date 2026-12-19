"use client";
import { Button } from "@/components/ui/button";
export default function ErrorView({reset}: {reset:()=>void}) {
  return <main className="grid min-h-dvh place-content-center gap-4 text-center">
    <p role="alert">Không thể tải trang. Vui lòng thử lại.</p>
    <Button onClick={reset}>Thử lại</Button>
  </main>;
}

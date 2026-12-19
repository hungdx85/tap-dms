"use client";

import { Button } from "@/components/ui/button";

export default function NavigationError({reset}:{reset:()=>void}) {
  return <section className="grid min-h-72 place-content-center gap-4 text-center">
    <p role="alert">Không thể tải trang. Vui lòng thử lại.</p>
    <Button onClick={reset}>Thử lại</Button>
  </section>;
}

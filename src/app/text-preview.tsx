"use client";

import { useState } from "react";
import { RefreshCw, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const samples = [
  "Xin chào, Việt Nam!",
  "Nắng sớm trên phố nhỏ.",
  "Đường về rợp bóng cây xanh.",
];

export function TextPreview() {
  const [text, setText] = useState(samples[0]);

  return (
    <div className="space-y-6 p-5 sm:p-8">
      <div className="grid gap-2">
        <Label htmlFor="preview">Văn bản mẫu</Label>
        <Input
          id="preview"
          className="h-11 px-3"
          value={text}
          placeholder="Nhập văn bản…"
          onChange={(event) => setText(event.target.value)}
        />
      </div>
      <output
        htmlFor="preview"
        className={cn(
          "grid min-h-44 place-items-center rounded-xl border bg-muted/40 p-6 text-center text-3xl font-semibold tracking-tight [overflow-wrap:anywhere] sm:text-4xl",
          "[background-image:radial-gradient(var(--border)_1px,transparent_1px)] [background-size:14px_14px]",
          !text.trim() && "text-muted-foreground"
        )}
      >
        {text.trim() || "Chưa có nội dung"}
      </output>
      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="outline" size="lg" onClick={() => setText(samples[0])}>
          <RotateCcw aria-hidden="true" /> Đặt lại
        </Button>
        <Button
          size="lg"
          onClick={() => setText(samples[(samples.indexOf(text) + 1) % samples.length])}
        >
          <RefreshCw aria-hidden="true" /> Đổi mẫu
        </Button>
      </div>
    </div>
  );
}

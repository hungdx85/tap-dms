import { CodeXml, Layers } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { TextPreview } from "./text-preview";

export default function Home() {
  return (
    <main className="grid min-h-svh place-items-center bg-muted/60 px-4 py-10">
      <section className="w-full min-w-0 max-w-2xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h1 className="flex items-center gap-3 text-2xl font-bold tracking-tight">
            <span className="rounded-xl bg-primary p-2 text-primary-foreground">
              <Layers aria-hidden="true" />
            </span>
            TAP DMS
          </h1>
          <Badge variant="outline" className="gap-1.5 bg-background px-3 py-1">
            <CodeXml aria-hidden="true" /> Bản phát triển
          </Badge>
        </div>
        <Card className="gap-0 rounded-2xl py-0 shadow-sm">
          <div className="space-y-1.5 p-5 sm:p-8">
            <h2 className="text-xl font-semibold tracking-tight">Xem trước giao diện</h2>
            <p className="text-muted-foreground">
              Nhập một câu hoặc đổi mẫu để kiểm tra cách hiển thị tiếng Việt.
            </p>
          </div>
          <Separator />
          <TextPreview />
        </Card>
      </section>
    </main>
  );
}

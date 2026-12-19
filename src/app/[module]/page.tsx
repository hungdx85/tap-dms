import { panels } from "@/lib/supabase/panels";
import Inventory from "../_sales/inventory";
import Sales from "../_sales/sales";
import "../san-pham/products.css";
import "../_sales/sales.css";
import Link from "next/link";
import { canVisit } from "@/lib/preview";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Construction } from "lucide-react";
import { Shell } from "@/components/shell";
import { Button } from "@/components/ui/button";
import { modules } from "@/lib/modules";
import { requirePreview, withPreview } from "@/lib/access";

export default async function ModulePage({params}:PageProps<"/[module]">) {
  const { module: slug } = await params;
  const current = modules.find(item=>item.path === "/"+slug);
  if (!current) notFound();
  if(slug==="kho-hang"){
    const {preview,initial}=await withPreview(panels[slug]);
    return <Shell active={current.path} preview={preview}><Inventory initial={initial} manage={preview.role!=="sales"}/></Shell>;
  }
  if(slug==="bang-gia"||slug==="bao-gia"||slug==="don-hang"){
    const {preview,initial}=await withPreview(panels[slug]);
    return <Shell active={current.path} preview={preview}><Sales initial={initial} key={slug} route={slug} account={preview}/></Shell>;
  }
  const preview=await requirePreview();
  if (!canVisit(current.path, preview.role)) redirect("/");
  return <Shell active={current.path} preview={preview}>
    <h1>{current.name}</h1>
    <section className="panel mt-6 flex min-h-80 flex-col items-center justify-center gap-4 text-center">
      <Construction size={38} className="text-blue-600"/>
      <h2>Đang phát triển</h2>
      <p className="text-slate-500">Phân hệ {current.name} sẽ có trong phiên bản sau.</p>
      <Button variant="outline" asChild><Link href="/"><ArrowLeft/>Về tổng quan</Link></Button>
    </section>
  </Shell>;
}

import { panels } from "@/lib/supabase/panels";
import Inventory from "@/app/_sales/inventory";
import Sales from "@/app/_sales/sales";
import "@/app/san-pham/products.css";
import "@/app/_sales/sales.css";
import Link from "@/components/navigation-link";
import { canVisit } from "@/lib/preview";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Construction } from "lucide-react";
import { OfficePage } from "@/components/shell";
import { Button } from "@/components/ui/button";
import { modules } from "@/lib/modules";
import { requirePreview, withPreview } from "@/lib/access";

export default async function ModulePage({params}:PageProps<"/[module]">) {
  const { module: slug } = await params;
  const current = modules.find(item=>item.path === "/"+slug);
  if (!current) notFound();
  if(slug==="kho-hang"){
    const {preview,initial}=await withPreview(panels[slug]);
    return <OfficePage version={preview.version}><Inventory initial={initial} manage={preview.role!=="sales"}/></OfficePage>;
  }
  if(slug==="bang-gia"||slug==="bao-gia"||slug==="don-hang"){
    const {preview,initial}=await withPreview(panels[slug]);
    return <OfficePage version={preview.version}><Sales initial={initial} key={slug} route={slug} account={preview}/></OfficePage>;
  }
  const preview=await requirePreview();
  if (!canVisit(current.path, preview.role)) redirect("/");
  return <OfficePage version={preview.version}>
    <h1>{current.name}</h1>
    <section className="panel mt-6 flex min-h-80 flex-col items-center justify-center gap-4 text-center">
      <Construction size={38} className="text-blue-600"/>
      <h2>Tính năng đang phát triển</h2>
      <p className="text-slate-500">Bạn chưa thể sử dụng mục {current.name} trong phiên bản này.</p>
      <Button variant="outline" asChild><Link href="/"><ArrowLeft/>Quay lại trang tổng quan</Link></Button>
    </section>
  </OfficePage>;
}

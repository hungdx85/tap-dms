import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Construction } from "lucide-react";
import { Shell } from "@/components/shell";
import { Button } from "@/components/ui/button";
import { modules } from "@/lib/modules";
import { requireUser } from "@/lib/access";

export default async function ModulePage({params}:PageProps<"/[module]">) {
  const { module: slug } = await params;
  const current = modules.find(item=>item.path === "/"+slug);
  if (!current) notFound();
  const email = await requireUser();
  return <Shell active={current.path} email={email}>
    <h1>{current.name}</h1>
    <section className="panel mt-6 flex min-h-80 flex-col items-center justify-center gap-4 text-center">
      <Construction size={38} className="text-blue-600"/>
      <h2>Đang phát triển</h2>
      <p className="text-slate-500">Phân hệ {current.name} sẽ có trong phiên bản sau.</p>
      <Button variant="outline" asChild><Link href="/"><ArrowLeft/>Về tổng quan</Link></Button>
    </section>
  </Shell>;
}

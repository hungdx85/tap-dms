export default function Loading(){
  return <div role="status" className="mx-auto max-w-6xl space-y-5 p-6 motion-safe:animate-pulse">
    <span className="sr-only">Đang tải dữ liệu…</span>
    <div className="h-8 w-48 rounded-lg bg-slate-200"/>
    <div className="grid gap-4 sm:grid-cols-3">
      {[1,2,3].map(i=><div key={i} className="h-28 rounded-xl bg-slate-100"/>)}
    </div>
    <div className="h-64 rounded-xl bg-slate-100"/>
  </div>;
}

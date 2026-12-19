// Development only. Run manually with the authorized Supabase CLI session.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { illustration } from "./catalog-art.mjs";

const remote = "--remote=jwhekvsqnznlxrycoitk";
const file = "de000003-0000-4000-8000-000000000001.webp";
function query(sql, write=false) {
  const result = execFileSync("supabase", ["db","query",remote,write?"--yes":"--read-only",sql],
    {encoding:"utf8",stdio:["ignore","pipe","inherit"]});
  return JSON.parse(result).rows;
}
const candidates = `
  select 'category' kind, id, code, 0 variant from public.categories
  where code in ('IT','OFF','COM','ACC','LAP','PC','MON','PRN','SSD','RAM','MOU','KEY')
    and image_path is null
  union all
  select 'product', p.id, c.code, right(p.sku,2)::integer from public.products p
  join public.categories c on c.id=p.category_id join public.brands b on b.id=p.brand_id
  where p.sku ~ '^DEMO-[A-Z]+-[A-Z]+-(0[1-9]|[12][0-9]|3[0-2])$'
    and p.sku='DEMO-'||c.code||'-'||b.code||'-'||right(p.sku,2)
    and p.part_number='TAP-DEMO-'||right(p.sku,2)
    and not exists (select from public.product_images i where i.product_id=p.id)`;
const rows = query(`select d.*, exists(select from storage.objects where bucket_id='product-images'
  and name=d.id::text||'/${file}') uploaded from (${candidates}) d
  where exists(select from storage.buckets where id='product-images' and not public)
  order by kind,id`);
console.log("Unassigned demo records:",rows.length);
if (!rows.length) process.exit(0);
const temp = mkdtempSync(join(tmpdir(),"tap-art-"));
try {
  for (const row of rows) {
    if(row.uploaded) continue;
    if(!/^[a-f0-9-]{36}$/.test(row.id)) throw Error("Invalid id");
    const local = join(temp,row.id+".webp");
    await illustration(row.code,row.variant).toFile(local);
    execFileSync("supabase",["storage","cp","--experimental",remote,"--yes","--content-type","image/webp",
      local,`ss:///product-images/${row.id}/${file}`],{stdio:"inherit"});
  }
  // Re-check emptiness at write time. Never replace a manually assigned gallery.
  console.log(query(`with ready as (
    select d.*, o.name path from (${candidates}) d join storage.objects o
    on o.bucket_id='product-images' and o.name=d.id::text||'/${file}'
  ), assigned as (
    update public.categories c set image_path=r.path from ready r
    where r.kind='category' and c.id=r.id and c.image_path is null returning c.id
  ), inserted as (
    insert into public.product_images(product_id,object_path,position,is_primary)
    select id,path,0,true from ready where kind='product'
    on conflict do nothing returning product_id
  ) select (select count(*) from assigned) categories,(select count(*) from inserted) products`,true));
} finally {
  rmSync(temp,{recursive:true,force:true});
}

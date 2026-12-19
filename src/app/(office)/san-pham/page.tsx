import { panels } from "@/lib/supabase/panels";
import { OfficePage } from "@/components/shell";
import { withPreview } from "@/lib/access";
import Catalog from "@/app/san-pham/catalog";
import "@/app/san-pham/products.css";

export default async function ProductsPage() {
  const {preview,initial}=await withPreview(panels["san-pham"]);
  return <OfficePage version={preview.version}><Catalog initial={initial} editable={preview.role!=="sales"}/></OfficePage>;
}

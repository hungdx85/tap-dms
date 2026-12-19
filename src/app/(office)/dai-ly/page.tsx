import { panels } from "@/lib/supabase/panels";
import { OfficePage } from "@/components/shell";
import { withPreview } from "@/lib/access";
import Directory from "@/app/dai-ly/directory";
import "@/app/san-pham/products.css";
import "@/app/dai-ly/dealers.css";

export default async function DealersPage() {
  const {preview,initial}=await withPreview(panels["dai-ly"]);
  return <OfficePage version={preview.version}><Directory initial={initial} admin={preview.role==='admin'} editable={preview.role!=="sales"}/></OfficePage>;
}

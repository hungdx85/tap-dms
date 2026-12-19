import { panels } from "@/lib/supabase/panels";
import { Shell } from "@/components/shell";
import { withPreview } from "@/lib/access";
import Catalog from "./catalog";
import "./products.css";

export default async function ProductsPage() {
  const {preview,initial}=await withPreview(panels["san-pham"]);
  return <Shell active="/san-pham" preview={preview}><Catalog initial={initial} editable={preview.role!=="sales"}/></Shell>;
}

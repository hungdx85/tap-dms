import { panels } from "@/lib/supabase/panels";
import { Shell } from "@/components/shell";
import { withPreview } from "@/lib/access";
import Directory from "./directory";
import "../san-pham/products.css";
import "./dealers.css";

export default async function DealersPage() {
  const {preview,initial}=await withPreview(panels["dai-ly"]);
  return <Shell active="/dai-ly" preview={preview}><Directory initial={initial} admin={preview.role==='admin'} editable={preview.role!=="sales"}/></Shell>;
}

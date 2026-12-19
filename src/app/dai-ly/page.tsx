import { Shell } from "@/components/shell";
import { requirePreview } from "@/lib/access";
import Directory from "./directory";
import "../san-pham/products.css";
import "./dealers.css";

export default async function DealersPage() {
  const preview = await requirePreview();
  return <Shell active="/dai-ly" preview={preview}><Directory admin={preview.role==='admin'} editable={preview.role!=="sales"}/></Shell>;
}

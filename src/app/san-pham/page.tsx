import { Shell } from "@/components/shell";
import { requirePreview } from "@/lib/access";
import Catalog from "./catalog";
import "./products.css";

export default async function ProductsPage() {
  const preview = await requirePreview();
  return <Shell active="/san-pham" preview={preview}><Catalog editable={preview.role!=="sales"}/></Shell>;
}

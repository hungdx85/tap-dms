import { Shell } from "@/components/shell";
import { requireUser } from "@/lib/access";
import Catalog from "./catalog";
import "./products.css";

export default async function ProductsPage() {
  const email = await requireUser();
  return <Shell active="/san-pham" email={email}><Catalog /></Shell>;
}

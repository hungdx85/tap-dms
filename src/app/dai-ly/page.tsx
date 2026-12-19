import { Shell } from "@/components/shell";
import { requireUser } from "@/lib/access";
import Directory from "./directory";
import "../san-pham/products.css";
import "./dealers.css";

export default async function DealersPage() {
  const email = await requireUser();
  return <Shell active="/dai-ly" email={email}><Directory /></Shell>;
}

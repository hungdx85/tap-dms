import { requirePreview } from "@/lib/access";
import { Shell } from "@/components/shell";
import { Dashboard } from "@/components/dashboard";

export default async function Home() {
  const preview = await requirePreview();
  return <Shell active="/" preview={preview}><Dashboard personal={preview.role==="sales"}/></Shell>;
}

import { Shell } from "@/components/shell";
import { requirePreview } from "@/lib/access";

export default async function OfficeLayout({children}:{children:React.ReactNode}) {
  const preview=await requirePreview();
  return <Shell key={preview.version} preview={preview}>{children}</Shell>;
}

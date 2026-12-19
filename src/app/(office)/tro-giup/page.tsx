import { requirePreview } from "@/lib/access";
import { library } from "@/lib/documents";
import { OfficePage } from "@/components/shell";
import { DocumentLibrary } from "@/components/document-library";

export default async function Help(){
  const preview=await requirePreview();
  return <OfficePage version={preview.version}>
    <DocumentLibrary area="office" documents={library(preview.role)}/>
  </OfficePage>;
}

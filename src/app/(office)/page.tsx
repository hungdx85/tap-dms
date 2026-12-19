import { today } from "@/lib/sales-format";
import { withPreview } from "@/lib/access";
import { OfficePage } from "@/components/shell";
import { Dashboard, type Summary } from "@/components/dashboard";

export default async function Home() {
  const {preview,initial}=await withPreview(async client=>{
    const {data,error}=await client.rpc("business_summary",{date_from:today(-29),date_to:today()});
    return error?undefined:data as unknown as Summary;
  });
  return <OfficePage version={preview.version}><Dashboard initial={initial} personal={preview.role==="sales"}/></OfficePage>;
}

import { requireUser } from "@/lib/access";
import { Shell } from "@/components/shell";
import { Dashboard } from "@/components/dashboard";

export default async function Home() {
  const email = await requireUser();
  return <Shell active="/" email={email}><Dashboard/></Shell>;
}

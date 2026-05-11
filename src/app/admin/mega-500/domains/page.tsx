import { Mega500Hero, Mega500DomainGrid } from "@/components/Mega500Cards";
import { getPersistedMega500Domains } from "@/modules/mega-500/mega500Db";

export default async function Page() {
  const domains = await getPersistedMega500Domains();
  return <><Mega500Hero title="Mega 500 domain queue" description="Persisted execution domains. Each domain should be implemented, checked, documented, and handed off before the next domain starts." /><Mega500DomainGrid domains={domains} /></>;
}

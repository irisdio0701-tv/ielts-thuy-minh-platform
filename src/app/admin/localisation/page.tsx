import { EnterpriseReadinessPanel } from "@/components/EnterpriseReadinessPanel";
import { PageHero } from "@/components/PageHero";

export default function LocalisationPage() { return <><PageHero kicker="Stage 49" title="Internationalisation and localisation" description="Production-facing UI is currently governed as English-only. Future locale expansion requires translation QA and safe score wording in every locale." aside={<p>No unsafe score wording in any locale.</p>} /><EnterpriseReadinessPanel focus="localisation" /></>; }

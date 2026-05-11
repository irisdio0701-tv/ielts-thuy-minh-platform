import { EnterpriseReadinessPanel } from "@/components/EnterpriseReadinessPanel";
import { PageHero } from "@/components/PageHero";

export default function MarketplacePage() { return <><PageHero kicker="Stage 47" title="Teacher marketplace readiness" description="Teacher profiles, verification, service listings, booking quality, internal ratings, and teacher tiers remain gated until strict approval and quality controls exist." aside={<p>Payment and payout features remain intentionally excluded.</p>} /><EnterpriseReadinessPanel focus="marketplace" /></>; }

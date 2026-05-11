import { EnterpriseReadinessPanel } from "@/components/EnterpriseReadinessPanel";
import { PageHero } from "@/components/PageHero";

export default function BiPage() { return <><PageHero kicker="Stage 43" title="Data warehouse and BI readiness" description="Fact tables, ETL jobs, cohort analysis, retention analysis, and content ROI must be backed by live operational evidence before production reporting expands." aside={<p>Privacy and consent gates apply to all exports.</p>} /><EnterpriseReadinessPanel focus="bi" /></>; }

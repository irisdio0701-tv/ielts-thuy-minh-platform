import { EnterpriseReadinessPanel } from "@/components/EnterpriseReadinessPanel";
import { PageHero } from "@/components/PageHero";

export default function IntegrationsPage() { return <><PageHero kicker="Stage 45" title="External integrations and API platform" description="API keys, webhooks, LMS export, CRM sync, partner API, rate limits, docs, and integration audit logs remain gated by stored credentials and audit evidence." aside={<p>Protect student privacy and rate-limit partner systems.</p>} /><EnterpriseReadinessPanel focus="integrations" /></>; }

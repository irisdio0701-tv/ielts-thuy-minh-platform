import { EnterpriseReadinessPanel } from "@/components/EnterpriseReadinessPanel";
import { PageHero } from "@/components/PageHero";

export default function NativeMobilePage() { return <><PageHero kicker="Stage 46" title="Native mobile app readiness" description="Mobile API contracts, push notification readiness, offline sync design, audio recorder compatibility, token auth, and release checklist are tracked as readiness evidence only." aside={<p>PWA remains the current mobile surface. No native app is built yet.</p>} /><EnterpriseReadinessPanel focus="mobile" /></>; }

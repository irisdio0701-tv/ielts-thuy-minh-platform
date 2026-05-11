import { AdvancedFeatureFlagsTable } from "@/components/AdvancedExpansionCards";
import { PageHero } from "@/components/PageHero";
export default function AiBetaPage() {
  return (
    <>
      <PageHero
        kicker="Stage 40 credential-gated"
        title="Controlled AI Teacher readiness gate"
        description="The AI provider architecture is present, but production AI remains credential-gated and disabled unless environment variables, rate limits, audit logging, and admin approval are explicitly enabled."
        aside={<p>No mock AI is allowed in production. Keep teacher escalation, context boundaries, and usage logging active before launch.</p>}
      />
      <AdvancedFeatureFlagsTable />
    </>
  );
}

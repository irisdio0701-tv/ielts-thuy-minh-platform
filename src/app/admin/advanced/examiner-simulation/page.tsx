import { AdvancedFeatureFlagsTable } from "@/components/AdvancedExpansionCards";
import { PageHero } from "@/components/PageHero";
export default function ExaminerSimulationPage() {
  return (
    <>
      <PageHero
        kicker="Stage 41 credential-gated"
        title="Examiner simulation readiness"
        description="Non-official Speaking and Writing simulation is prepared as a guarded workflow with confidence warnings, teacher review separation, and Estimated IELTS-style feedback wording."
        aside={<p>The feature flag stays off until provider credentials, audit logs, teacher review, and student-facing warnings are verified.</p>}
      />
      <AdvancedFeatureFlagsTable />
    </>
  );
}

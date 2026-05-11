import {
  StudentAnalyticsSummary,
  SkillTrendCards,
  StudyPlanAnalyticsPanel,
  WeaknessCards,
  ReportExportsPanel,
} from "@/components/AnalyticsCards";
import { InsightCards } from "@/components/InsightCards";
import { PageHero } from "@/components/PageHero";
import { getStudentDashboardData } from "@/modules/dashboard/managementData";

export default async function AnalyticsPage() {
  const student = await getStudentDashboardData();

  return (
    <>
      <PageHero
        kicker="Stage 10 analytics"
        title="Student progress, insights, and next action."
        description="A learner-facing dashboard that uses persisted practice, submission, and feedback records. Empty areas stay honest until real student data exists."
        aside={<p><strong>Status:</strong> {student.empty_state}<br />Next: {student.recommended_next_practice}</p>}
      />
      <StudentAnalyticsSummary />
      <InsightCards />
      <SkillTrendCards />
      <StudyPlanAnalyticsPanel />
      <section className="card">
        <h2>Top repeated weaknesses</h2>
        <WeaknessCards />
      </section>
      <section className="card">
        <h2>Report exports</h2>
        <ReportExportsPanel />
      </section>
    </>
  );
}

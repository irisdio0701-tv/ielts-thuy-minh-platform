import { PageHero } from "@/components/PageHero";
import { TeacherAtRiskPanel } from "@/components/AnalyticsCards";
export default function AtRiskStudentsPage() { return <><PageHero kicker="At-risk students" title="Learners who need teacher intervention." description="Flags combine band gap, deadline pressure, plan adherence, and recent trend to help teachers decide who needs attention first." aside={<p>Stage 10 keeps this scoped to assigned students.</p>} /><TeacherAtRiskPanel /></>; }

import { PageHero } from "@/components/PageHero";
import { TeacherAtRiskPanel, SkillTrendCards } from "@/components/AnalyticsCards";
export default function TeacherStudentAnalyticsPage() { return <><PageHero kicker="Teacher student analytics" title="Assigned learner progress overview." description="A teacher-facing view for tracking students who are slipping behind their plan or need human feedback before the next practice cycle." aside={<p>Current reference data includes one at-risk student record.</p>} /><TeacherAtRiskPanel /><SkillTrendCards /></>; }

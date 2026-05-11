import { PageHero } from "@/components/PageHero";
import { ReportExportsPanel, StudentAnalyticsSummary } from "@/components/AnalyticsCards";
export default function StudentReportsPage() { return <><PageHero kicker="Student reports" title="Progress reports for learners and parents." description="Generate safe progress reports from analytics snapshots: progress summary, weakness plan, vocabulary status, and teacher-feedback highlights." aside={<p>Exports are HTML/CSV/JSONL handles until storage is connected.</p>} /><StudentAnalyticsSummary /><ReportExportsPanel /></>; }

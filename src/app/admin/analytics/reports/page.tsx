import { PageHero } from "@/components/PageHero";
import { ReportExportsPanel, AdminAnalyticsPanel } from "@/components/AnalyticsCards";
export default function AdminReportsPage() { return <><PageHero kicker="Admin reports" title="Exports for content, calibration, and platform health." description="Stage 10 defines HTML, CSV, and JSONL-style reference export records for student progress, content quality, and scoring calibration." aside={<p>Production can persist generated files with Prisma and object storage.</p>} /><AdminAnalyticsPanel /><ReportExportsPanel /></>; }

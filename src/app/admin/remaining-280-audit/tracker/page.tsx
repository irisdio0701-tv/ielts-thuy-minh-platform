import { RemainingAuditHero } from "@/components/Remaining280AuditCards";
import { getPersistedRemaining280Report } from "@/modules/remaining-audit/remainingAuditDb";

export default async function Page() {
  const report = await getPersistedRemaining280Report();
  return <><RemainingAuditHero title="Updated tracker output" description="Tracker data mirrors persisted remaining-stage audit records and can be exported or re-audited after each domain pass." /><section className="panel"><pre>{JSON.stringify({ summary: report.summary, by_priority: report.by_priority, output_files: report.output_files, source: report.source }, null, 2)}</pre></section></>;
}

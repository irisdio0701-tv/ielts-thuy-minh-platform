import { EnterpriseReadinessPanel } from "@/components/EnterpriseReadinessPanel";
import { PageHero } from "@/components/PageHero";

export default function IntegrityPage() { return <><PageHero kicker="Stage 42" title="Academic integrity and anti-cheating" description="Plagiarism hooks, template memorisation signals, copy-paste tracking, suspicious timing, multi-account signals, and admin review flags are shown from QA records." aside={<p>Use human review, not automatic punishment.</p>} /><EnterpriseReadinessPanel focus="integrity" /></>; }

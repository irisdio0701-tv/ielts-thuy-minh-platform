import { PageHero } from "@/components/PageHero";
import { ReadingAnalyticsPanel, WeaknessCards } from "@/components/AnalyticsCards";
export default function ReadingAnalyticsPage() { return <><PageHero kicker="Reading analytics" title="Question-type accuracy and time pressure." description="Track T/F/NG, matching headings, completion accuracy, average time per question, topics, and repeated reading mistake tags." aside={<p>Focus: T/F/NG confusion and paraphrase recognition.</p>} /><ReadingAnalyticsPanel /><WeaknessCards /></>; }

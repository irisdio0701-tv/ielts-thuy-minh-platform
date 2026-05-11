import { TrangAnhStageHero, TokenGrid } from "@/components/TrangAnhExpansionCards";
import { designTokens, TRANG_ANH_BRAND } from "@/modules/stages51to100/uiuxData";
export default function Page() { return <><TrangAnhStageHero kicker="IELTS THÙY MINH" title="Public style guide preview" description="A lightweight preview of the ocean-blue identity, score wording, and visual tone for future marketing, dashboards, reports, and student screens." /><TokenGrid tokens={designTokens} /><section className="panel" style={{ marginTop: 18 }}><h2>{TRANG_ANH_BRAND.scoreLabel}</h2><p>Use this phrase consistently for student learning estimates. Teacher feedback can be reviewed and released, but the product must not imply exam-board scoring.</p></section></>; }


import { TrangAnhStageHero, StageSummaryCards, StageMatrix, TokenGrid } from "@/components/TrangAnhExpansionCards";
import { TRANG_ANH_BRAND, uiuxStages, designTokens, designQaChecklist } from "@/modules/stages51to100/uiuxData";

export default function Page() {
  const ready = uiuxStages.filter((stage) => stage.status.includes("ready")).length;
  return (
    <>
      <TrangAnhStageHero
        kicker="Stages 51-100"
        title="IELTS THÙY MINH UI/UX command center"
        description="Ocean-blue visual system, responsive surfaces, accessibility, motion, reporting, and final style governance are now tracked from one admin surface."
        links={[{ href: "/admin/trang-anh-ui/stages", label: "View all UI stages" }, { href: "/admin/design-system", label: "Design system" }]}
      />
      <StageSummaryCards total={uiuxStages.length} ready={ready} scaffolded={uiuxStages.length - ready} label="UI/UX stages" />
      <section className="grid grid-2" style={{ marginTop: 18 }}>
        <div className="panel">
          <p className="kicker">Brand</p>
          <h2>{TRANG_ANH_BRAND.name}</h2>
          <p>{TRANG_ANH_BRAND.visualTone}</p>
          <div className="badge-list">{TRANG_ANH_BRAND.safeClaims.map((claim) => <span className="badge green" key={claim}>{claim}</span>)}</div>
        </div>
        <div className="panel">
          <p className="kicker">Design QA</p>
          <h2>Non-negotiables</h2>
          <ul>{designQaChecklist.map((item) => <li key={item}>{item}</li>)}</ul>
        </div>
      </section>
      <div style={{ marginTop: 18 }}><TokenGrid tokens={designTokens} /></div>
      <section className="panel" style={{ marginTop: 18 }}>
        <h2>Stage matrix preview</h2>
        <StageMatrix stages={uiuxStages.slice(0, 12)} />
      </section>
    </>
  );
}

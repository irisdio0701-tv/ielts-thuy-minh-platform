import { TrangAnhStageHero, StageMatrix } from "@/components/TrangAnhExpansionCards";
import { uiuxStages } from "@/modules/stages51to100/uiuxData";

export default function Page() {
  return (
    <>
      <TrangAnhStageHero
        kicker="UI/UX stage matrix"
        title="Stages 51-100 implementation map"
        description="Every Thùy Minh UI/UX stage has a route, deliverable checklist, and wording guardrail so the frontend can evolve without losing compliance."
      />
      <StageMatrix stages={uiuxStages} />
    </>
  );
}

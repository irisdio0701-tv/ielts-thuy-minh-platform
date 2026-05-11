import { Mega500Hero, Mega500StageTable } from "@/components/Mega500Cards";
import { getPersistedMega500PrioritySummary, getPersistedMega500Stages } from "@/modules/mega-500/mega500Db";

export default async function Page() {
  const [prioritySummary, stages] = await Promise.all([getPersistedMega500PrioritySummary(), getPersistedMega500Stages(500)]);
  return <><Mega500Hero title="Priority execution map" description="P0 stages are critical gates. P1 and P2 stages harden expansion, scale, polish, operations, and long-term maturity." /><section className="grid grid-3">{prioritySummary.map((item) => <div className="metric-card" key={item.priority}><p>{item.priority}</p><div className="metric-value">{item.count}</div><p>Persisted stages in this priority lane.</p></div>)}</section><section className="panel" style={{ marginTop: 18 }}><h2>P0 stages</h2><Mega500StageTable stages={stages.filter((stage) => stage.priority === "P0")} /></section></>;
}

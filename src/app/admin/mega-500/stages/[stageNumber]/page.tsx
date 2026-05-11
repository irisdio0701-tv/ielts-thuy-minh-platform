import { notFound } from "next/navigation";
import { Mega500Hero } from "@/components/Mega500Cards";
import { getPersistedMega500Stage } from "@/modules/mega-500/mega500Db";

export default async function Page({ params }: { params: { stageNumber: string } }) {
  const stage = await getPersistedMega500Stage(Number(params.stageNumber));
  if (!stage) notFound();
  return <><Mega500Hero title={`Stage ${stage.stage}: ${stage.title}`} description={stage.purpose} /><section className="grid grid-2"><div className="panel"><p className="kicker">Domain</p><h2>{stage.domain}</h2><p>{stage.why_it_matters}</p><span className={stage.priority === "P0" ? "badge red" : stage.priority === "P1" ? "badge amber" : "badge"}>{stage.priority}</span></div><div className="panel"><p className="kicker">Implementation note</p><p>{stage.codex_direction}</p><span className="badge">{stage.status}</span></div></section><section className="grid grid-2" style={{ marginTop: 18 }}><div className="panel"><h2>Deliverables</h2>{stage.deliverables.length > 0 ? <ul>{stage.deliverables.map((item) => <li key={item}>{item}</li>)}</ul> : <p>No deliverables have been persisted for this stage yet.</p>}</div><div className="panel"><h2>Acceptance criteria</h2>{stage.acceptance_criteria.length > 0 ? <ul>{stage.acceptance_criteria.map((item) => <li key={item}>{item}</li>)}</ul> : <p>No acceptance criteria have been persisted for this stage yet.</p>}</div></section></>;
}

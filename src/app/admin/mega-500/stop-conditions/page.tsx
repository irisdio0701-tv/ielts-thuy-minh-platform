import { Mega500Hero } from "@/components/Mega500Cards";
import { getPersistedMega500Summary } from "@/modules/mega-500/mega500Db";

export default async function Page() {
  const summary = await getPersistedMega500Summary();
  return <><Mega500Hero title="Mega 500 stop conditions" description="If any persisted stop condition becomes true, implementation pauses until the risk is fixed or explicitly accepted." /><section className="grid grid-2">{summary.stopConditions.length > 0 ? summary.stopConditions.map((condition) => <div className="card" key={condition}><span className="badge red">stop</span><h3>{condition}</h3><p>Pause implementation, document the blocker, and resolve the risk before continuing the next domain.</p></div>) : <div className="card"><span className="badge amber">empty</span><h3>No stop conditions are persisted yet</h3><p>Create MegaCompletionGate records with stopCondition enabled before treating this page as production-complete.</p></div>}</section></>;
}

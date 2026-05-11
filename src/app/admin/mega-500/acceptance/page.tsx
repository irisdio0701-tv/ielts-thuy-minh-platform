import { Mega500Hero, Mega500GateList, Mega500EmptyState } from "@/components/Mega500Cards";
import { getPersistedMega500Gates, getPersistedMega500Summary } from "@/modules/mega-500/mega500Db";

export default async function Page() {
  const [gates, summary] = await Promise.all([getPersistedMega500Gates(), getPersistedMega500Summary()]);
  return <><Mega500Hero title="Acceptance gates for stages 221-720" description="Every domain pass must satisfy persisted gates before it can be treated as complete." /><Mega500GateList gates={gates} /><section className="panel" style={{ marginTop: 18 }}><h2>Global rules from production gates</h2>{summary.ruleList.length > 0 ? <ul>{summary.ruleList.map((rule) => <li key={rule}>{rule}</li>)}</ul> : <Mega500EmptyState message="No persisted non-stop gate rules are available yet." />}</section></>;
}

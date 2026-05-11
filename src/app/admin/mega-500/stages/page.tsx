import { Mega500Hero, Mega500StageTable } from "@/components/Mega500Cards";
import { getPersistedMega500Stages } from "@/modules/mega-500/mega500Db";

export default async function Page() {
  const stages = await getPersistedMega500Stages(500);
  return <><Mega500Hero title="All stages 221-720" description="Database-backed completion backlog. Use this page for triage and handoff references with evidence-first completion rules." /><Mega500StageTable stages={stages} /></>;
}

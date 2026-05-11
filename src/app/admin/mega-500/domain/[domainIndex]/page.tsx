import { notFound } from "next/navigation";
import { Mega500Hero, Mega500StageTable } from "@/components/Mega500Cards";
import { getPersistedMega500Domain } from "@/modules/mega-500/mega500Db";

export default async function Page({ params }: { params: { domainIndex: string } }) {
  const domain = await getPersistedMega500Domain(Number(params.domainIndex));
  if (!domain) notFound();
  return <><Mega500Hero title={domain.domain} description={`Domain ${domain.domainIndex}: stages ${domain.stageStart}-${domain.stageEnd}. Complete this lane only when persisted stage evidence exists.`} /><section className="grid grid-4"><div className="metric-card"><p>Stages</p><div className="metric-value">{domain.stageCount}</div><p>Total persisted in domain.</p></div><div className="metric-card"><p>P0</p><div className="metric-value">{domain.p0}</div><p>Critical gates.</p></div><div className="metric-card"><p>P1</p><div className="metric-value">{domain.p1}</div><p>High priority.</p></div><div className="metric-card"><p>P2</p><div className="metric-value">{domain.p2}</div><p>Hardening backlog.</p></div></section><section className="panel" style={{ marginTop: 18 }}><Mega500StageTable stages={domain.stages} /></section></>;
}

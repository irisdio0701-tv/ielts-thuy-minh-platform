import { PageHero } from "@/components/PageHero";
import { getCurrentUserPracticeQueueData } from "@/modules/practice/practiceDb";

export default async function PracticeQueuePage() {
  const data = await getCurrentUserPracticeQueueData();
  return <><PageHero kicker="Practice queue" title="Today focus with reasons for each task." description="The queue uses attempt history where available, then falls back to reviewed content availability without inventing student weaknesses." aside={<p>Source: {data.source}</p>} />
    {data.emptyState ? <section className="panel"><h2>Queue note</h2><p>{data.emptyState}</p></section> : null}
    {data.queue ? <section className="grid grid-3">{data.queue.tasks.map((task) => <article className="card" key={task.taskId}><p className="kicker">{task.estimatedMinutes} minutes</p><h3>{task.taskType.replaceAll("_", " ")}</h3><p>{task.reason}</p></article>)}</section> : null}
    <section className="panel" style={{ marginTop: 18 }}><h2>Skill evidence</h2><div className="grid grid-4">{data.skillAccuracy?.map((item) => <article className="card" key={item.skill}><h3>{item.label}</h3><p>{item.attempts} scored attempts.</p><p>{typeof item.accuracy === "number" ? `${Math.round(item.accuracy * 100)}% recent accuracy` : "No scored attempt yet."}</p></article>)}</div></section>
  </>;
}

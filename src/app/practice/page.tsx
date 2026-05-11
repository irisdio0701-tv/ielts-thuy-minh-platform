import Link from "next/link";
import { PageHero } from "@/components/PageHero";
const modes = ["Learning Mode", "Exam Mode", "Weakness Mode", "Bookmarked Mode", "Wrong Questions Mode"];
import { getPracticeHubData } from "@/modules/practice/practiceDb";

export default async function PracticePage() {
  const hub = await getPracticeHubData();
  return <><PageHero kicker="Practice mode" title="Choose a skill, mode, and feedback depth." description="Practice connects published question-bank content to scoring, explanations, review center, and study plan updates." aside={<div className="badge-list">{modes.map((mode) => <span className="badge amber" key={mode}>{mode}</span>)}</div>} />
    {hub.emptyState ? <section className="panel"><h2>No published practice yet</h2><p>{hub.emptyState}</p><Link className="button secondary" href="/admin/content">Review content</Link></section> : null}
    <section className="grid grid-4">{hub.cards.map((skill) => <article className="card" key={skill.href}><p className="kicker">{skill.ready ? "Published" : "Not open yet"}</p><h3>{skill.label}</h3><p>{skill.published} published items. {skill.pendingReview} pending review. {skill.draft} draft.</p><Link className={skill.ready ? "button" : "button secondary"} href={skill.ready ? skill.href : "/question-bank"}>{skill.ready ? "Start Practice" : "View Question Bank"}</Link></article>)}</section>
  </>;
}

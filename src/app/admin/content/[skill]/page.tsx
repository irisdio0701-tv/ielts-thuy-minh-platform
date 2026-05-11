import { PageHero } from "@/components/PageHero";
import { ContentTable } from "@/components/ContentTable";
import { listContentForWorkflow } from "@/modules/review/contentDbWorkflow";
import type { Skill } from "@/modules/shared/types";

const allowed = ["reading", "listening", "writing", "speaking", "vocab"];

export default async function AdminSkillContentPage({ params }: { params: { skill: string } }) {
  const skill = allowed.includes(params.skill) ? (params.skill as Skill) : "reading";
  const items = (await listContentForWorkflow({ take: 100 })).filter((item) => item.skill === skill);

  return (
    <>
      <PageHero
        kicker="Skill content review"
        title={`${skill} review queue`}
        description="Validate required fields, edit payloads, approve content, and publish only after review."
        aside={<p>Draft and needs-revision items are visible here but never on student pages.</p>}
      />
      {items.length ? (
        <ContentTable items={items} admin />
      ) : (
        <section className="panel">
          <h2>No {skill} content yet</h2>
          <p>Content will appear here after it is imported or created as a persisted draft.</p>
        </section>
      )}
    </>
  );
}

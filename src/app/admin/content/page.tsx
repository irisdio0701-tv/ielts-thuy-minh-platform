import { PageHero } from "@/components/PageHero";
import { ContentTable } from "@/components/ContentTable";
import { listContentForWorkflow } from "@/modules/review/contentDbWorkflow";

export default async function AdminContentPage() {
  const items = await listContentForWorkflow({ take: 100 });

  return (
    <>
      <PageHero
        kicker="Content review"
        title="Import does not mean publish."
        description="Search, filter, preview, edit, approve, publish, unpublish, archive, request revisions, and publish selected content only after validation."
        aside={<p>Warning: Only publish content after teacher/admin review. Published content will be visible to students.</p>}
      />
      <div className="card">
        <div className="btn-row" style={{ marginTop: 0, marginBottom: 18 }}>
          <a className="button" href="/admin/cms-import">Import content</a>
          <a className="button secondary" href="/admin/content-qa">Validate selected</a>
          <a className="button secondary" href="/admin/question-audit/publish-gate">Open publish gate</a>
        </div>
        {items.length ? (
          <ContentTable items={items} admin />
        ) : (
          <div className="panel">
            <h2>No persisted content yet</h2>
            <p>Import or create content as draft, then review and approve it before publishing to students.</p>
          </div>
        )}
      </div>
    </>
  );
}

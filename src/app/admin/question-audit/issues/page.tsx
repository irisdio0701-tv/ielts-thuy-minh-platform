import { JsonSchemaPanel, TrangAnhStageHero } from "@/components/TrangAnhExpansionCards";
import { questionAuditIssueSchema, wordLevelAuditResultSchema } from "@/modules/stages201to220/questionAuditData";
import { getPersistedQuestionAuditIssues, getPersistedWordLevelAuditResults } from "@/modules/question-audit/questionAuditDb";

export default async function Page() {
  const [issues, wordLevelResults] = await Promise.all([getPersistedQuestionAuditIssues(), getPersistedWordLevelAuditResults()]);
  return (
    <>
      <TrangAnhStageHero
        kicker="Audit issues"
        title="Question, answer-key, and word-level issue registry"
        description="Critical issues stay open until resolved or reviewed; student publishing is blocked whenever a critical required-field or answer-key problem exists. This page reads persisted audit records from the review workflow."
      />
      <section className="grid grid-2">
        <JsonSchemaPanel title="Question audit issue schema" schema={questionAuditIssueSchema} />
        <JsonSchemaPanel title="Word-level audit schema" schema={wordLevelAuditResultSchema} />
      </section>
      <section className="panel" style={{ marginTop: 18 }}>
        <h2>Persisted audit issues</h2>
        {issues.length ? (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Content</th><th>Skill</th><th>Field</th><th>Issue</th><th>Severity</th><th>Status</th></tr></thead>
              <tbody>{issues.map((issue) => <tr key={issue.id}><td>{issue.contentId}</td><td>{issue.skill}</td><td>{issue.fieldPath}</td><td>{issue.message}</td><td>{issue.severity}</td><td>{issue.status}</td></tr>)}</tbody>
            </table>
          </div>
        ) : <p>No persisted question-audit issues are available yet. Run a production audit job and store the results before showing issue records here.</p>}
      </section>
      <section className="panel" style={{ marginTop: 18 }}>
        <h2>Word-level audit results</h2>
        {wordLevelResults.length ? <pre>{JSON.stringify(wordLevelResults.slice(0, 20), null, 2)}</pre> : <p>No persisted word-level audit results are available yet.</p>}
      </section>
    </>
  );
}

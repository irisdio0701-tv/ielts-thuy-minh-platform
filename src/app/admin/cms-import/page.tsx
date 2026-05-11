import { listImportBatches } from "@/modules/cms/importDb";
import { importWorkflowSteps, requiredFieldsBySkill, type ImportSkill } from "@/modules/cms/importSystem";

const importSkills = Object.keys(requiredFieldsBySkill) as ImportSkill[];

export default async function CmsImportPage() {
  const batches = await listImportBatches(12);

  return (
    <>
      <section className="page-hero">
        <p className="kicker">CMS Import</p>
        <h1>Safe IELTS Content Import</h1>
        <p>
          Upload mapped CSV or JSON rows, validate them server-side, then import valid content as draft only.
          Imported questions are never published automatically.
        </p>
      </section>

      <section className="grid grid-2">
        <article className="panel">
          <h2>Import Workflow</h2>
          <ol>{importWorkflowSteps.map((step) => <li key={step}>{step}</li>)}</ol>
          <p className="muted">
            XLSX files should be exported to CSV/JSON unless the deployment enables an XLSX parser. This prevents
            spreadsheet parsing from silently changing production content.
          </p>
        </article>

        <article className="panel">
          <h2>Upload and Validate</h2>
          <form className="stack" action="/api/admin/cms-import/preview" method="post" encType="multipart/form-data">
            <label className="friendly-field">
              <span>Batch name</span>
              <input name="batchName" placeholder="May Academic Reading import" />
            </label>
            <label className="friendly-field">
              <span>Question file</span>
              <input name="file" type="file" accept=".csv,.json,.xlsx" />
            </label>
            <label className="friendly-field">
              <span>Bulk paste mapped rows</span>
              <textarea
                name="bulkRows"
                placeholder="Paste JSON array or CSV rows with headers such as skill, question_type, question_prompt, correct_answer, explanation, difficulty, target_band."
              />
            </label>
            <div className="btn-row">
              <button type="submit">Validate Preview</button>
              {importSkills.map((skill) => (
                <button key={skill} type="submit" formAction={`/api/admin/import/${skill}`} className="secondary">
                  Import {skill} Drafts
                </button>
              ))}
            </div>
          </form>
        </article>
      </section>

      <section className="panel">
        <h2>Recent Import Batches</h2>
        {batches.length === 0 ? (
          <p className="muted">No persisted import batches have been uploaded yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Batch</th>
                  <th>Status</th>
                  <th>Format</th>
                  <th>Rows</th>
                  <th>Valid</th>
                  <th>Failed</th>
                  <th>Uploaded</th>
                </tr>
              </thead>
              <tbody>
                {batches.map((batch) => (
                  <tr key={batch.id}>
                    <td>{batch.batchName}</td>
                    <td><span className="status-pill">{batch.status}</span></td>
                    <td>{batch.format}</td>
                    <td>{batch.totalRows}</td>
                    <td>{batch.successfulRows}</td>
                    <td>{batch.failedRows}</td>
                    <td>{batch.uploadedAt.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel">
        <h2>Required Fields by Skill</h2>
        <div className="grid grid-4">
          {Object.entries(requiredFieldsBySkill).map(([skill, fields]) => (
            <article className="metric-card" key={skill}>
              <p className="kicker">{skill}</p>
              <ul>{fields.map((field) => <li key={field}>{field}</li>)}</ul>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}

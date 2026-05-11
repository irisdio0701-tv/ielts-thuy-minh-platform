import { PageHero } from "@/components/PageHero";
import { getQuestionPublishBatchPlan } from "@/modules/question-bank/questionPublishBatchPlanner";

export const dynamic = "force-dynamic";

export default function QuestionPublishBatchesPage() {
  const plan = getQuestionPublishBatchPlan({ batchSize: 10000 });

  return (
    <>
      <PageHero
        kicker="Publish batches"
        title="10,000-question release batches"
        description="Move IELTS questions into production in controlled batches with answer-key, suitability, audio, and review gates."
        aside={<p>Blocked batches remain hidden from students until every required gate passes.</p>}
      />

      <section className="grid grid-4">
        <article className="metric-card">
          <span>Batch Size</span>
          <strong>{plan.batchSize.toLocaleString()}</strong>
          <p>Maximum operational release size per run.</p>
        </article>
        <article className="metric-card">
          <span>Ready</span>
          <strong>{plan.readyToPublish.toLocaleString()}</strong>
          <p>AI/rule-gated items prepared for controlled release.</p>
        </article>
        <article className="metric-card">
          <span>Blocked</span>
          <strong>{plan.blocked.toLocaleString()}</strong>
          <p>Items still blocked by missing audio or review gates.</p>
        </article>
        <article className="metric-card">
          <span>Audio Deleted</span>
          <strong>{plan.audioDeleted}</strong>
          <p>Publish planning must preserve all generated audio.</p>
        </article>
      </section>

      <section className="grid grid-2">
        <article className="panel">
          <h2>First Ready Batches</h2>
          <div className="responsive-table">
            <table>
              <thead>
                <tr>
                  <th>Batch</th>
                  <th>Skill</th>
                  <th>Start</th>
                  <th>End</th>
                  <th>Count</th>
                </tr>
              </thead>
              <tbody>
                {plan.firstReadyBatches.map((batch) => (
                  <tr key={`${batch.status}-${batch.batchNumber}`}>
                    <td>{batch.batchNumber}</td>
                    <td>{batch.skill}</td>
                    <td>{batch.startQuestionId}</td>
                    <td>{batch.endQuestionId}</td>
                    <td>{batch.count.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
        <article className="panel">
          <h2>First Blocked Batches</h2>
          <div className="responsive-table">
            <table>
              <thead>
                <tr>
                  <th>Batch</th>
                  <th>Skill</th>
                  <th>Start</th>
                  <th>End</th>
                  <th>Reason</th>
                </tr>
              </thead>
              <tbody>
                {plan.firstBlockedBatches.map((batch) => (
                  <tr key={`${batch.status}-${batch.batchNumber}`}>
                    <td>{batch.batchNumber}</td>
                    <td>{batch.skill}</td>
                    <td>{batch.startQuestionId}</td>
                    <td>{batch.endQuestionId}</td>
                    <td>{batch.gate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      </section>

      <section className="panel">
        <h2>Required Gates</h2>
        <ul className="feature-list">
          {plan.requiredBeforePublishing.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <p>{plan.warning}</p>
      </section>
    </>
  );
}

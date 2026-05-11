import { writingAiScoringPromptTemplate } from "@/modules/writing/writingAssessment";

const taskTypes = [
  { value: "academic_task_1", label: "Academic Task 1" },
  { value: "general_task_1", label: "General Training Task 1" },
  { value: "task_2", label: "Task 2 Essay" },
];

export default function WritingCorrectionPage() {
  return (
    <>
      <section className="page-hero">
        <p className="kicker">Writing Assessment</p>
        <h1>IELTS Writing Band Assessment</h1>
        <p>
          Submit an original Writing response for an IELTS-style practice estimate. AI scoring is clearly labelled as an
          estimate, and teacher review remains the final quality control step.
        </p>
      </section>

      <section className="grid grid-2">
        <article className="panel">
          <h2>Submit Writing for Assessment</h2>
          <form action="/api/student/writing/submit" method="post">
            <label className="friendly-field">
              <span>Task type</span>
              <select name="taskType" defaultValue="task_2">
                {taskTypes.map((task) => (
                  <option key={task.value} value={task.value}>
                    {task.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="friendly-field">
              <span>Writing prompt</span>
              <textarea
                name="prompt"
                required
                rows={5}
                placeholder="Paste the IELTS Writing prompt here. For Academic Task 1, describe the chart, table, map, or process clearly."
              />
            </label>
            <label className="friendly-field">
              <span>Your response</span>
              <textarea
                name="answer"
                required
                rows={14}
                placeholder="Write or paste your full response here. Task 1 should usually be at least 150 words; Task 2 should usually be at least 250 words."
              />
            </label>
            <div className="btn-row">
              <button className="button" type="submit">Submit for Practice Estimate</button>
              <a className="button secondary" href="/teacher/review-queue">Teacher Review Queue</a>
            </div>
          </form>
        </article>

        <article className="panel">
          <h2>Assessment Criteria</h2>
          <ul>
            <li>Task Response or Task Achievement</li>
            <li>Coherence and Cohesion</li>
            <li>Lexical Resource</li>
            <li>Grammatical Range and Accuracy</li>
          </ul>
          <p>
            The practice endpoint validates task type, prompt, response length, word-count risk, topic relevance, grammar
            signals, vocabulary range, and structure. Teacher-reviewed scores must be stored separately from AI estimates.
          </p>
        </article>
      </section>

      <section className="panel">
        <h2>AI Scoring Service Contract</h2>
        <p>
          Production AI scoring must return structured JSON and must never be presented as an official IELTS result.
        </p>
        <pre>{writingAiScoringPromptTemplate}</pre>
      </section>
    </>
  );
}

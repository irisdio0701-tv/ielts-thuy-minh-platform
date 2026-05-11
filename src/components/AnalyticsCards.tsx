import { MetricCard, ProgressBar } from "@/components/Metrics";
import { getServerRole, getServerUserId } from "@/lib/auth/serverRole";
import { getTeacherAnalyticsReport } from "@/modules/analytics/teacherAnalyticsDb";
import { getStudentAnalyticsReport } from "@/modules/analytics/studentAnalyticsDb";
import { getPersistedAnalyticsReportExports } from "@/modules/analytics/analyticsDb";
import {
  getAdminDashboardData,
  getStudentDashboardData,
  getTeacherDashboardData,
} from "@/modules/dashboard/managementData";


async function getCurrentStudentAnalytics(section: string) {
  const userId = getServerUserId();
  return userId ? await getStudentAnalyticsReport(userId, section) : null;
}

function metricValue(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : "-";
}
function EmptyAnalyticsState({ title, detail }: { title: string; detail: string }) {
  return (
    <article className="card">
      <p className="kicker">Database-backed view</p>
      <h3>{title}</h3>
      <p>{detail}</p>
    </article>
  );
}

export async function StudentAnalyticsSummary() {
  const data = await getStudentDashboardData();

  return (
    <section className="grid grid-4">
      <MetricCard label="Enrolled courses" value={data.courses} detail={data.empty_state} />
      <MetricCard label="Completed practice" value={data.completed_tasks} detail="saved attempts" />
      <MetricCard label="Teacher feedback" value={data.teacher_feedback} detail="visible feedback items" />
      <MetricCard
        label="Productive submissions"
        value={data.writing_submissions + data.speaking_submissions}
        detail="Writing and Speaking work stored in the database"
      />
    </section>
  );
}

export async function SkillTrendCards() {
  const report = await getCurrentStudentAnalytics("skills") as { items?: Array<{ skill: string; attempts: number; averageBand: number | null; accuracyPercent: number | null; totalPracticeMinutes: number }> } | null;
  const skills = Array.isArray(report?.items) ? report.items : [];

  return (
    <section className="grid grid-4">
      {skills.length ? skills.map((skill) => (
        <article className="card" key={skill.skill}>
          <p className="kicker">{skill.skill}</p>
          <h3>{metricValue(skill.averageBand)} band</h3>
          <p>{skill.attempts} persisted attempt{skill.attempts === 1 ? "" : "s"}</p>
          <ProgressBar value={skill.accuracyPercent ?? 0} />
          <p>{skill.totalPracticeMinutes} practice minutes recorded.</p>
        </article>
      )) : (
        <EmptyAnalyticsState
          title="Skill trends will appear after scored attempts"
          detail="Reading, Listening, Writing, and Speaking trends are calculated only from persisted attempts and reviewed submissions."
        />
      )}
    </section>
  );
}

export async function WeaknessCards() {
  const report = await getCurrentStudentAnalytics("weaknesses") as { items?: Array<{ tag: string; count: number; affectedQuestions: number; recommendedAction: string }> } | null;
  const weaknesses = Array.isArray(report?.items) ? report.items : [];

  return (
    <section className="grid grid-2">
      {weaknesses.length ? weaknesses.slice(0, 8).map((weakness) => (
        <article className="card" key={weakness.tag}>
          <p className="badge amber">weakness signal</p>
          <h3>{weakness.tag}</h3>
          <p>{weakness.count} occurrence{weakness.count === 1 ? "" : "s"} across {weakness.affectedQuestions} question{weakness.affectedQuestions === 1 ? "" : "s"}.</p>
          <p>{weakness.recommendedAction}</p>
        </article>
      )) : (
        <EmptyAnalyticsState
          title="No repeated weaknesses detected yet"
          detail="Mistake tags will appear here after submitted answers are scored and reviewed."
        />
      )}
    </section>
  );
}

export async function ContentQualityTable() {
  const data = await getAdminDashboardData();
  const rows = [
    {
      area: "Questions pending review",
      count: data.pending_review_questions,
      status: data.pending_review_questions > 0 ? "Needs reviewer action" : "Clear",
      action: "Assign a reviewer before publishing.",
    },
    {
      area: "Missing answer keys",
      count: data.missing_answer_keys,
      status: data.missing_answer_keys > 0 ? "Blocked" : "Clear",
      action: "Create and verify answer keys.",
    },
    {
      area: "Missing Listening audio",
      count: data.missing_audio,
      status: data.missing_audio > 0 ? "Blocked" : "Clear",
      action: "Render, upload, and verify audio before publication.",
    },
    {
      area: "Content issues",
      count: data.content_issues,
      status: data.content_issues > 0 ? "Needs QA" : "Clear",
      action: "Review content QA findings.",
    },
  ];

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Quality area</th>
            <th>Count</th>
            <th>Status</th>
            <th>Required action</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.area}>
              <td>{row.area}</td>
              <td>{row.count}</td>
              <td><span className={"badge " + (row.count > 0 ? "amber" : "green")}>{row.status}</span></td>
              <td>{row.action}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export async function StudyPlanAnalyticsPanel() {
  const report = await getCurrentStudentAnalytics("study-plan") as { metrics?: { activePlan?: boolean; planTasks?: number; queueTasks?: number }; items?: Array<{ id: string; skill: string; taskType: string; estimatedMinutes: number; status: string; reason: string }> } | null;
  const recommendations = Array.isArray(report?.items) ? report.items : [];

  return (
    <section className="grid grid-3">
      <MetricCard label="Active study plan" value={report?.metrics?.activePlan ? 1 : 0} detail="persisted plan status" />
      <MetricCard label="Plan tasks" value={report?.metrics?.planTasks ?? 0} detail="scheduled study-plan tasks" />
      <MetricCard label="Practice queue" value={report?.metrics?.queueTasks ?? 0} detail="recommended queued practice" />
      {recommendations.slice(0, 3).map((item) => (
        <article className="card" key={item.id}>
          <p className="kicker">{item.skill}</p>
          <h3>{item.taskType}</h3>
          <p>{item.estimatedMinutes} minutes - {item.status}</p>
          <p>{item.reason}</p>
        </article>
      ))}
    </section>
  );
}

export async function ReadingAnalyticsPanel() {
  const report = await getCurrentStudentAnalytics("reading") as { metrics?: { attempts: number; averageBand: number | null; accuracyPercent: number | null; totalPracticeMinutes: number }; items?: Array<{ id: string; mode: string; estimatedBand: number | null; submittedAt: string | null }> } | null;
  const attempts = Array.isArray(report?.items) ? report.items : [];

  return (
    <section className="grid grid-2">
      <MetricCard label="Reading attempts" value={report?.metrics?.attempts ?? 0} detail="persisted Reading records" />
      <MetricCard label="Average band" value={metricValue(report?.metrics?.averageBand)} detail="from saved attempts" />
      {attempts.length ? attempts.slice(0, 4).map((attempt) => (
        <article className="card" key={attempt.id}><p className="kicker">Reading</p><h3>{attempt.mode}</h3><p>Band evidence: {metricValue(attempt.estimatedBand)}</p><p>{attempt.submittedAt || "In progress"}</p></article>
      )) : <EmptyAnalyticsState title="Reading accuracy will appear after submissions" detail="Question-type accuracy is calculated from stored student answers and verified answer keys." />}
    </section>
  );
}

export async function ListeningAnalyticsPanel() {
  const report = await getCurrentStudentAnalytics("listening") as { metrics?: { attempts: number; averageBand: number | null; accuracyPercent: number | null; totalPracticeMinutes: number }; items?: Array<{ id: string; mode: string; estimatedBand: number | null; submittedAt: string | null }> } | null;
  const attempts = Array.isArray(report?.items) ? report.items : [];

  return (
    <section className="grid grid-3">
      <MetricCard label="Listening attempts" value={report?.metrics?.attempts ?? 0} detail="persisted Listening records" />
      <MetricCard label="Average band" value={metricValue(report?.metrics?.averageBand)} detail="from saved attempts" />
      <MetricCard label="Practice minutes" value={report?.metrics?.totalPracticeMinutes ?? 0} detail="timed answer evidence" />
      {attempts.length ? attempts.slice(0, 3).map((attempt) => (
        <article className="card" key={attempt.id}><p className="kicker">Listening</p><h3>{attempt.mode}</h3><p>Band evidence: {metricValue(attempt.estimatedBand)}</p><p>{attempt.submittedAt || "In progress"}</p></article>
      )) : <EmptyAnalyticsState title="Listening analytics are awaiting real attempts" detail="Spelling, distractor, number/date, and transcript-review trends require submitted Listening answers." />}
    </section>
  );
}

export async function WritingAnalyticsPanel() {
  const report = await getCurrentStudentAnalytics("writing") as { metrics?: { totalSubmissions: number; averageBand: number | null; averageWordCount: number | null; pendingTeacherReview: number }; items?: Array<{ id: string; taskId: string; estimatedBand: number | null; wordCount: number; feedbackSummary: string | null }> } | null;
  const submissions = Array.isArray(report?.items) ? report.items : [];

  return (
    <section className="grid grid-4">
      <MetricCard label="Writing submissions" value={report?.metrics?.totalSubmissions ?? 0} detail="stored responses" />
      <MetricCard label="Average band" value={metricValue(report?.metrics?.averageBand)} detail="estimated or reviewed" />
      <MetricCard label="Average words" value={metricValue(report?.metrics?.averageWordCount)} detail="word-count evidence" />
      <MetricCard label="Pending review" value={report?.metrics?.pendingTeacherReview ?? 0} detail="teacher review status" />
      {submissions.slice(0, 4).map((item) => <article className="card" key={item.id}><p className="kicker">Writing task</p><h3>{item.taskId}</h3><p>{item.wordCount} words - band {metricValue(item.estimatedBand)}</p><p>{item.feedbackSummary || "Feedback is not available yet."}</p></article>)}
    </section>
  );
}

export async function SpeakingAnalyticsPanel() {
  const report = await getCurrentStudentAnalytics("speaking") as { metrics?: { totalSubmissions: number; averageBand: number | null; averageDurationSeconds: number | null; pendingReview: number }; items?: Array<{ id: string; questionId: string; estimatedBand: number | null; durationSeconds: number; feedbackSummary: string | null }> } | null;
  const submissions = Array.isArray(report?.items) ? report.items : [];

  return (
    <section className="grid grid-4">
      <MetricCard label="Speaking submissions" value={report?.metrics?.totalSubmissions ?? 0} detail="saved recordings" />
      <MetricCard label="Average band" value={metricValue(report?.metrics?.averageBand)} detail="estimated or reviewed" />
      <MetricCard label="Average duration" value={metricValue(report?.metrics?.averageDurationSeconds)} detail="seconds" />
      <MetricCard label="Pending review" value={report?.metrics?.pendingReview ?? 0} detail="teacher review status" />
      {submissions.slice(0, 4).map((item) => <article className="card" key={item.id}><p className="kicker">Speaking prompt</p><h3>{item.questionId}</h3><p>{item.durationSeconds} seconds - band {metricValue(item.estimatedBand)}</p><p>{item.feedbackSummary || "Feedback is not available yet."}</p></article>)}
    </section>
  );
}

export async function VocabularyAnalyticsPanel() {
  const report = await getCurrentStudentAnalytics("vocabulary") as { metrics?: { dueReviews: number; totalReviews: number; averageGameScore: number | null; totalGameSessions: number }; items?: Array<{ id: string; stage?: string; gameId?: string; score?: number; dueAt?: string | null }> } | null;
  const items = Array.isArray(report?.items) ? report.items : [];

  return (
    <section className="grid grid-3">
      <MetricCard label="Due SRS reviews" value={report?.metrics?.dueReviews ?? 0} detail="vocabulary reviews due" />
      <MetricCard label="Total reviews" value={report?.metrics?.totalReviews ?? 0} detail="stored SRS records" />
      <MetricCard label="Game sessions" value={report?.metrics?.totalGameSessions ?? 0} detail="practice game evidence" />
      {items.length ? items.slice(0, 6).map((item) => <article className="card" key={item.id}><p className="kicker">Vocabulary activity</p><h3>{item.stage || item.gameId || "Practice"}</h3><p>{item.score !== undefined ? `Score: ${item.score}` : `Due: ${item.dueAt || "not scheduled"}`}</p></article>) : <EmptyAnalyticsState title="Vocabulary analytics are not populated yet" detail="SRS retention, mastered terms, and due reviews will appear after vocabulary study records are persisted." />}
    </section>
  );
}

export async function ReportExportsPanel() {
  const role = getServerRole();
  const userId = getServerUserId();
  const allExports = await getPersistedAnalyticsReportExports();
  const isAdmin = role === "admin" || role === "super_admin";
  const exports = isAdmin
    ? allExports
    : allExports.filter((item) => item.scopeId === userId || item.createdBy === userId || item.scope === "student");

  return (
    <section className="grid grid-3">
      {exports.length ? exports.slice(0, 9).map((item) => (
        <article className="card" key={item.id}>
          <p className="kicker">{item.scope}{item.scopeId ? ` - ${item.scopeId}` : ""}</p>
          <h3>{item.reportType}</h3>
          <p><strong>Format:</strong> {item.format.toUpperCase()}</p>
          <p><strong>Created:</strong> {item.createdAt}</p>
          <p className="small"><strong>File:</strong> {item.filePath}</p>
          {"filters" in item && item.filters && typeof item.filters === "object" ? (
            <p className="small">Status: {String((item.filters as Record<string, unknown>).exportStatus || "persisted")}</p>
          ) : null}
        </article>
      )) : (
        <EmptyAnalyticsState
          title="No persisted report exports yet"
          detail="Report export records are created through the analytics export workflow and then picked up by the private worker or storage pipeline."
        />
      )}
    </section>
  );
}

export async function TeacherAnalyticsPanel() {
  const userId = getServerUserId();
  const role = getServerRole();
  const data = userId ? await getTeacherAnalyticsReport(userId, role, "summary") : null;
  const metrics = data?.metrics;

  return (
    <section className="grid grid-4">
      <MetricCard label="Assigned students" value={metrics?.assignedStudents ?? 0} detail={data?.empty_state || "assigned learner records"} />
      <MetricCard label="Assigned courses" value={metrics?.assignedCourses ?? 0} detail="teacher-owned or admin-visible courses" />
      <MetricCard label="Writing reviews" value={metrics?.pendingWritingReviews ?? 0} detail="pending teacher review" />
      <MetricCard label="Speaking reviews" value={metrics?.pendingSpeakingReviews ?? 0} detail="pending teacher review" />
      <MetricCard label="Answer key issues" value={metrics?.answerKeyIssues ?? 0} detail="teacher verification queue" />
      <MetricCard label="Practice attempts" value={metrics?.attempts ?? 0} detail="persisted assigned-student attempts" />
      <MetricCard label="Writing submissions" value={metrics?.writingSubmissions ?? 0} detail="assigned-student writing records" />
      <MetricCard label="Speaking submissions" value={metrics?.speakingSubmissions ?? 0} detail="assigned-student speaking records" />
    </section>
  );
}

export async function TeacherAtRiskPanel() {
  const userId = getServerUserId();
  const role = getServerRole();
  const data = userId ? await getTeacherAnalyticsReport(userId, role, "at-risk-students") : null;
  type RiskStudent = { id: string; name: string; email: string; riskLevel: string; riskReasons: string[] };
  const report = data as { at_risk_students?: RiskStudent[] } | null;
  const students: RiskStudent[] = Array.isArray(report?.at_risk_students) ? report.at_risk_students : [];

  return (
    <section className="grid grid-2">
      {students.length ? (
        students.slice(0, 8).map((student) => (
          <article className="card" key={student.id}>
            <p className={"badge " + (student.riskLevel === "high" ? "red" : "amber")}>{student.riskLevel} risk</p>
            <h3>{student.name}</h3>
            <p>{student.email}</p>
            <ul>{student.riskReasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>
          </article>
        ))
      ) : (
        <EmptyAnalyticsState
          title="No at-risk student signals yet"
          detail="At-risk detection reads assigned students, attempts, submissions, score evidence, and released feedback records."
        />
      )}
    </section>
  );
}

export async function AdminAnalyticsPanel() {
  const data = await getAdminDashboardData();

  return (
    <section className="grid grid-4">
      <MetricCard label="Total students" value={data.total_students} detail="database records" />
      <MetricCard label="Active students" value={data.active_students} detail="active accounts" />
      <MetricCard label="Teachers" value={data.total_teachers} detail="teacher accounts" />
      <MetricCard label="Persisted questions" value={data.total_questions} detail="stored production records" />
      <MetricCard label="Published questions" value={data.published_questions} detail="student-visible content" />
      <MetricCard label="Draft questions" value={data.draft_questions} detail="not yet published" />
      <MetricCard label="Pending review" value={data.pending_review_questions} detail="human review queue" />
      <MetricCard label="Mock tests completed" value={data.mock_tests_completed} detail="submitted/scored/reviewed sessions" />
      <MetricCard label="Writing submissions" value={data.writing_submissions} detail="stored submissions" />
      <MetricCard label="Speaking submissions" value={data.speaking_submissions} detail="stored recordings" />
      <MetricCard label="Missing answer keys" value={data.missing_answer_keys} detail="publish blockers" />
      <MetricCard label="Missing audio" value={data.missing_audio} detail="Listening publish blockers" />
    </section>
  );
}






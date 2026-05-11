import { PageHero } from "@/components/PageHero";
import { MetricCard } from "@/components/Metrics";
import { getCalibrationSummary } from "@/modules/review/teacherReviewDb";

export default async function CalibrationPage() {
  const summary = await getCalibrationSummary();

  return (
    <>
      <PageHero
        kicker="Calibration dashboard"
        title="AI vs teacher scoring trust layer."
        description="Admins can inspect real calibration records by skill, engine version, mismatch reason, and critical difference status."
        aside={<p>Students must not see calibration status, engine issue notes, or disagreement labels.</p>}
      />
      <section className="grid grid-4">
        <MetricCard label="Avg difference" value={summary.averageDifference.toFixed(2)} />
        <MetricCard label="Within 0.5" value={`${summary.withinHalfBand}/${summary.records}`} />
        <MetricCard label="Critical" value={summary.criticalRecords} />
        <MetricCard label="Engine versions" value={summary.engineVersions} />
      </section>
      <section className="grid grid-2" style={{ marginTop: 18 }}>
        {summary.items.length ? summary.items.map((record) => (
          <article className="card" key={record.id}>
            <p className="kicker">{record.submissionType} - {record.calibrationStatus}</p>
            <h3>{record.submissionId}</h3>
            <p>AI {record.aiOverallBand} vs Teacher {record.teacherOverallBand}. Difference {record.overallDifference}.</p>
            <p>Engine: {record.engineVersionId}</p>
            <div className="badge-list">
              {record.qualityFlags.length ? record.qualityFlags.map((flag) => <span className="badge amber" key={flag}>{flag}</span>) : <span className="badge green">No quality flags</span>}
            </div>
          </article>
        )) : (
          <article className="card">
            <p className="kicker">Awaiting calibration records</p>
            <h3>No calibration data yet</h3>
            <p>Calibration cards will appear after AI-scored submissions receive teacher-reviewed scores.</p>
          </article>
        )}
      </section>
    </>
  );
}

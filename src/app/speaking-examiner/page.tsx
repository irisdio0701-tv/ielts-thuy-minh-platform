import { SpeakingRecorder } from "@/components/SpeakingRecorder";
import { getPronunciationEngineStatus, getSpeakingPartTiming } from "@/modules/speaking/speakingAssessment";

export default function SpeakingExaminerPage() {
  const pronunciation = getPronunciationEngineStatus();
  const parts = ["part1", "part2", "part3"] as const;
  return (
    <>
      <section className="page-hero">
        <p className="kicker">Speaking Examiner</p>
        <h1>IELTS Speaking Practice and Assessment</h1>
        <p>Record real answers in the browser, follow IELTS Part 1, Part 2, and Part 3 timing, and send recordings for AI or teacher review.</p>
      </section>
      <section className="grid grid-3">
        {parts.map((part) => {
          const timing = getSpeakingPartTiming(part);
          return <article className="metric-card" key={part}><p className="kicker">{part.toUpperCase()}</p><h3>{timing.label}</h3><p>Preparation: {timing.preparation_seconds}s</p><p>Speaking: {timing.speaking_seconds}s</p></article>;
        })}
      </section>
      <SpeakingRecorder />
      <section className="panel">
        <h2>Pronunciation Scoring Status</h2>
        <p><strong>{pronunciation.label}</strong></p>
        <p>{pronunciation.feedback_mode}</p>
        <p>{pronunciation.note}</p>
      </section>
    </>
  );
}

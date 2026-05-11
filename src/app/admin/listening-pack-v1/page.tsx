import fs from "node:fs";
import path from "node:path";

export const dynamic = "force-dynamic";

const root = process.cwd();
const packRoot = path.join(root, "data", "imports", "ielts-academic-listening-pack-v1");

type TestSummary = {
  id: string;
  title: string;
  status: string;
  totalQuestions: number;
  disclaimer: string;
};

type SectionSummary = {
  id: string;
  testId: string;
  sectionNumber: number;
  sectionType: string;
  setting: string | null;
  questionRange: string;
  audioPath: string;
  transcript: string;
  audioVerification?: { duration_seconds?: number; audio_file_size_bytes?: number } | null;
};

function readJson<T>(filePath: string, fallback: T): T {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
}

export default function ListeningPackV1AdminPage() {
  const testsData = readJson<{ tests?: TestSummary[] }>(path.join(packRoot, "tests.json"), { tests: [] });
  const sectionsData = readJson<{ sections?: SectionSummary[] }>(path.join(packRoot, "sections.json"), { sections: [] });
  const questionsData = readJson<{ questions?: unknown[] }>(path.join(packRoot, "imported-question-bank.json"), { questions: [] });
  const tests = testsData.tests || [];
  const sections = sectionsData.sections || [];
  const questions = questionsData.questions || [];
  const firstTest = tests[0];
  const firstSections = firstTest ? sections.filter((section) => section.testId === firstTest.id) : [];

  return (
    <main style={{ padding: "32px", fontFamily: "Georgia, 'Times New Roman', serif", color: "#08245c", background: "#f7fbff", minHeight: "100vh" }}>
      <section style={{ background: "white", border: "1px solid #c9def7", borderRadius: 18, padding: 28, boxShadow: "0 18px 40px rgba(12, 55, 122, 0.10)" }}>
        <p style={{ textTransform: "uppercase", letterSpacing: "0.12em", fontWeight: 800, color: "#075bb8", margin: 0 }}>Admin QA</p>
        <h1 style={{ fontSize: 42, margin: "10px 0" }}>IELTS Academic Listening Pack v1</h1>
        <p style={{ fontSize: 18, maxWidth: 920 }}>
          IELTS-style academic practice material. Not an official IELTS test.
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(160px, 1fr))", gap: 16, marginTop: 24 }}>
          <Stat label="Tests" value={tests.length} />
          <Stat label="Sections" value={sections.length} />
          <Stat label="Questions" value={questions.length} />
          <Stat label="Audio MP3" value={sections.length} />
        </div>
      </section>

      <section style={{ marginTop: 24, display: "grid", gridTemplateColumns: "320px 1fr", gap: 24 }}>
        <div style={{ background: "white", border: "1px solid #c9def7", borderRadius: 18, padding: 20 }}>
          <h2 style={{ marginTop: 0 }}>Test list</h2>
          <div style={{ display: "grid", gap: 10, maxHeight: 620, overflow: "auto" }}>
            {tests.slice(0, 75).map((test) => (
              <a key={test.id} href={`/api/admin/listening-pack-v1?testId=${test.id}`} style={{ color: "#063f91", border: "1px solid #dbeafe", borderRadius: 12, padding: 12, textDecoration: "none", background: "#f8fbff" }}>
                <strong>{test.id}</strong>
                <br />
                <span>{test.totalQuestions} questions - {test.status}</span>
              </a>
            ))}
          </div>
        </div>
        <div style={{ background: "white", border: "1px solid #c9def7", borderRadius: 18, padding: 20 }}>
          <h2 style={{ marginTop: 0 }}>Preview: {firstTest?.id || "No pack imported"}</h2>
          <p>This admin preview exposes transcript and verification context for QA. Learner practice should reveal answer keys only after submission/review.</p>
          <div style={{ display: "grid", gap: 18 }}>
            {firstSections.map((section) => (
              <article key={section.id} style={{ border: "1px solid #dbeafe", borderRadius: 14, padding: 16, background: "#fbfdff" }}>
                <h3>Section {section.sectionNumber}: {section.setting || section.sectionType}</h3>
                <p><strong>Questions:</strong> {section.questionRange}</p>
                <audio controls src={section.audioPath} style={{ width: "100%" }} />
                <p style={{ fontSize: 13, color: "#335" }}><strong>Audio:</strong> {section.audioPath}</p>
                <details>
                  <summary style={{ cursor: "pointer", fontWeight: 800 }}>Transcript preview</summary>
                  <pre style={{ whiteSpace: "pre-wrap", background: "#eef6ff", padding: 12, borderRadius: 12 }}>{section.transcript.slice(0, 1200)}{section.transcript.length > 1200 ? "..." : ""}</pre>
                </details>
              </article>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div style={{ background: "linear-gradient(135deg, #eef7ff, #fff8df)", border: "1px solid #d7e7fb", borderRadius: 16, padding: 18 }}>
      <div style={{ fontSize: 13, textTransform: "uppercase", letterSpacing: "0.1em", color: "#075bb8", fontWeight: 800 }}>{label}</div>
      <div style={{ fontSize: 34, fontWeight: 900, marginTop: 8 }}>{value.toLocaleString()}</div>
    </div>
  );
}

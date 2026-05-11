import fs from "node:fs";
import path from "node:path";
import Image from "next/image";
import type { ReactNode } from "react";

export const revalidate = 300;

const root = process.cwd();
const packRoot = path.join(root, "data", "imports", "ielts-academic-reading-writing-speaking-pack-v1");
const disclaimer = "IELTS-style academic practice material. Not an official IELTS test.";

function readJson<T>(filePath: string, fallback: T): T {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
}

export default function RwsPackV1AdminPage() {
  const validation = readJson<{ counts?: Record<string, number> }>(path.join(packRoot, "validation-summary.json"), { counts: {} });
  const counts = validation.counts || {};
  const preview = readJson<{
    reading?: { passagesCount?: number; first?: { title?: string; passageText?: string } | null };
    writingTask1?: { first?: { code?: string; promptTranscript?: string; publicVisuals?: { png?: string; svg?: string }; modelAnswer?: string } | null };
    writingTask2?: { first?: { code?: string; promptTranscript?: string; modelAnswer?: string } | null };
    speaking?: { topicsCount?: number; first?: { partMapping?: string; questionTranscript?: string; sampleAnswer?: string } | null };
  }>(path.join(packRoot, "admin-preview.json"), {});
  const firstReading = preview.reading?.first;
  const firstTask1 = preview.writingTask1?.first;
  const firstTask2 = preview.writingTask2?.first;
  const firstSpeaking = preview.speaking?.first;
  const readingQuestionCount = counts.readingQuestions || 0;
  const writingItemCount = (counts.writingTask1 || 0) + (counts.writingTask2 || 0);
  const speakingQuestionCount = counts.speakingQuestions || 0;

  return (
    <main style={{ padding: "32px", fontFamily: "Georgia, 'Times New Roman', serif", color: "#08245c", background: "#f7fbff", minHeight: "100vh" }}>
      <section style={{ background: "white", border: "1px solid #c9def7", borderRadius: 18, padding: 28, boxShadow: "0 18px 40px rgba(12, 55, 122, 0.10)" }}>
        <p style={{ textTransform: "uppercase", letterSpacing: "0.12em", fontWeight: 800, color: "#075bb8", margin: 0 }}>Admin QA</p>
        <h1 style={{ fontSize: 42, margin: "10px 0" }}>IELTS Academic Reading/Writing/Speaking Pack v1</h1>
        <p style={{ fontSize: 18, maxWidth: 920 }}>{disclaimer}</p>
        <p style={{ fontSize: 15, maxWidth: 980 }}>
          Listening was skipped intentionally in this import. Speaking has 4 internal training sections per topic, mapped to IELTS Speaking Parts 1, 2 and 3; this page does not claim IELTS Speaking has 4 official parts.
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 16, marginTop: 24 }}>
          <Stat label="Reading tests" value={counts.readingTests || 0} />
          <Stat label="Reading questions" value={readingQuestionCount} />
          <Stat label="Writing items" value={writingItemCount} />
          <Stat label="Speaking questions" value={speakingQuestionCount} />
        </div>
      </section>

      <section style={{ marginTop: 24, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 18 }}>
        <PreviewCard title="Reading preview">
          <h3>{firstReading?.title || "No Reading imported"}</h3>
          <p><strong>Passages:</strong> {preview.reading?.passagesCount || counts.readingPassages || 0}</p>
          <pre style={preStyle}>{firstReading?.passageText}</pre>
        </PreviewCard>
        <PreviewCard title="Writing Task 1 preview">
          <h3>{firstTask1?.code}</h3>
          <p>{firstTask1?.promptTranscript}</p>
          {firstTask1?.publicVisuals?.png ? (
            <Image
              src={firstTask1.publicVisuals.png}
              alt="Writing Task 1 visual"
              width={900}
              height={540}
              loading="lazy"
              sizes="(max-width: 900px) 100vw, 33vw"
              style={{ width: "100%", height: "auto", border: "1px solid #dbeafe", borderRadius: 12 }}
            />
          ) : null}
          <details><summary>Model answer</summary><pre style={preStyle}>{firstTask1?.modelAnswer}</pre></details>
        </PreviewCard>
        <PreviewCard title="Writing Task 2 preview">
          <h3>{firstTask2?.code}</h3>
          <p>{firstTask2?.promptTranscript}</p>
          <details><summary>Model answer</summary><pre style={preStyle}>{firstTask2?.modelAnswer}</pre></details>
        </PreviewCard>
      </section>

      <section style={{ marginTop: 18 }}>
        <PreviewCard title="Speaking preview">
          <p><strong>Topics:</strong> {preview.speaking?.topicsCount || counts.speakingTopics || 0}</p>
          <p><strong>{firstSpeaking?.partMapping}</strong>: {firstSpeaking?.questionTranscript}</p>
          <details><summary>Sample response / answer guide</summary><pre style={preStyle}>{firstSpeaking?.sampleAnswer}</pre></details>
        </PreviewCard>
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

function PreviewCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <article style={{ background: "white", border: "1px solid #c9def7", borderRadius: 18, padding: 22, boxShadow: "0 12px 28px rgba(12, 55, 122, 0.08)" }}>
      <p style={{ textTransform: "uppercase", letterSpacing: "0.1em", fontWeight: 900, color: "#075bb8", marginTop: 0 }}>{title}</p>
      {children}
    </article>
  );
}

const preStyle = {
  whiteSpace: "pre-wrap",
  background: "#eef6ff",
  padding: 12,
  borderRadius: 12,
  maxHeight: 260,
  overflow: "auto",
  fontFamily: "Georgia, 'Times New Roman', serif",
  fontSize: 14,
} as const;

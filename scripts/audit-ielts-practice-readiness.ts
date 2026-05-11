import fs from "node:fs";
import path from "node:path";

type Skill = "reading" | "listening" | "writing" | "speaking";

type ImportedQuestion = {
  id: string;
  skill: Skill;
  question: string;
  status?: string;
  audioPath?: string;
  audioStatus?: string;
  audioScript?: string;
  passage?: string;
  answer?: string;
  alternatives?: string[];
  explanation?: string;
  blueprint?: string;
  sourcePack?: string;
};

type ReportEntry = {
  id: string;
  skill: Skill;
  reasons: string[];
};

const projectRoot = process.cwd();
const importsRoot = path.join(projectRoot, "data", "imports");
const reportDir = path.join(projectRoot, "data", "reports");
const externalReportDir = "D:\\THANH BINH THAI\\IELTS DOWNLOAD";

function readImportedQuestions() {
  const questions: ImportedQuestion[] = [];
  if (!fs.existsSync(importsRoot)) return questions;

  for (const entry of fs.readdirSync(importsRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const file = path.join(importsRoot, entry.name, "imported-question-bank.json");
    if (!fs.existsSync(file)) continue;
    const raw = JSON.parse(fs.readFileSync(file, "utf8")) as ImportedQuestion[] | { questions?: ImportedQuestion[] };
    const data = Array.isArray(raw) ? raw : raw.questions ?? [];
    questions.push(...data);
  }

  return questions;
}

function questionNumber(id: string) {
  const match = id.match(/_([0-9]{2})$/u);
  return match ? Number(match[1]) : Number.MAX_SAFE_INTEGER;
}

function setPrefix(id: string) {
  return id.replace(/_[0-9]{2}$/u, "");
}

function rangesFromScript(script = "") {
  const ranges: Array<{ start: number; end: number }> = [];
  const matcher = /questions?\s+([0-9]{1,2})\s*(?:to|-|–)\s*([0-9]{1,2})/giu;
  for (const match of script.matchAll(matcher)) {
    const start = Number(match[1]);
    const end = Number(match[2]);
    if (Number.isFinite(start) && Number.isFinite(end) && start <= end) ranges.push({ start, end });
  }
  return ranges;
}

function normalizedLifecycleStatus(status = "") {
  const raw = status.toLowerCase();
  if (raw.includes("published")) return "published";
  if (raw.includes("teacher_verified") || raw.includes("admin_approved")) return "teacher_verified";
  if (raw.includes("student_ready")) return "student_ready";
  if (raw.includes("blocked")) return "blocked";
  if (raw.includes("review")) return "needs_review";
  if (raw.includes("draft")) return "draft";
  if (raw.includes("auto") || raw.includes("generated") || raw.includes("synthetic")) return "needs_review";
  return "needs_review";
}

function hasObjectiveEvidence(item: ImportedQuestion) {
  const evidence = [item.blueprint, item.explanation, item.audioScript].filter(Boolean).join(" ");
  if (item.skill === "reading") return /paragraph|passage|evidence|highlight|sentence|section|line/iu.test(evidence);
  if (item.skill === "listening") return /timestamp|transcript|recording|speaker|audio|heard|evidence|at\s+\d/iu.test(evidence);
  return true;
}

function readinessReasons(item: ImportedQuestion, all: ImportedQuestion[]) {
  const reasons: string[] = [];
  const evidence = [
    item.id,
    item.question,
    item.status,
    item.audioScript,
    item.explanation,
    item.blueprint,
    item.sourcePack,
  ].filter(Boolean).join(" ");

  if (
    /^DRAFT\s+/iu.test(item.question)
    || /Title-derived source metadata only|title_metadata_only|local_title_metadata_fallback/iu.test(evidence)
    || /generated from downloaded title\/metadata|OpenAI was unavailable|current quota/iu.test(evidence)
  ) {
    reasons.push("metadata_or_draft_generated");
  }

  if (!item.sourcePack?.trim()) {
    reasons.push("missing_source_trace");
  }

  const copyrightEvidence = evidence
    .replace(/IELTS-style academic practice material\.\s*Not an official IELTS test\./giu, "")
    .replace(/not an official IELTS (?:test|recording|material)[^.]*\.?/giu, "");
  if (/official\s+ielts|cambridge\s+ielts|source:\s*cambridge|taken\s+from\s+ielts\.org|past\s+paper/iu.test(copyrightEvidence)) {
    reasons.push("copyright_or_official_source_risk");
  }

  const lifecycleStatus = normalizedLifecycleStatus(item.status);
  if (!["teacher_verified", "student_ready", "published"].includes(lifecycleStatus)) {
    reasons.push("not_teacher_or_admin_verified");
  }

  const answerText = typeof item.answer === "string" ? item.answer : item.answer == null ? "" : JSON.stringify(item.answer);
  if ((item.skill === "reading" || item.skill === "listening") && !answerText.trim() && !(item.alternatives ?? []).length) {
    reasons.push("missing_objective_answer_key");
  }

  if ((item.skill === "reading" || item.skill === "listening") && (item.explanation ?? "").trim().length < 20) {
    reasons.push("weak_or_missing_explanation");
  }

  if ((item.skill === "reading" || item.skill === "listening") && !hasObjectiveEvidence(item)) {
    reasons.push("missing_objective_evidence_trace");
  }

  if (item.skill === "reading") {
    const wordCount = item.passage?.trim().split(/\s+/u).filter(Boolean).length ?? 0;
    if (!item.passage || wordCount < 120) reasons.push("missing_or_short_reading_passage");
  }

  if (item.skill === "listening") {
    if (!item.audioPath || item.audioStatus !== "available") reasons.push("missing_playable_audio");
    if (!item.audioScript || item.audioScript.trim().length < 120) reasons.push("missing_transcript_or_audio_script");
    if (/Title-derived source metadata only/iu.test(item.audioScript ?? "")) reasons.push("audio_not_transcribed");

    const prefix = setPrefix(item.id);
    const set = all.filter((candidate) => candidate.skill === item.skill && setPrefix(candidate.id) === prefix);
    const currentNumber = questionNumber(item.id);
    const matchingRange = rangesFromScript(item.audioScript).find((range) => currentNumber >= range.start && currentNumber <= range.end);
    if (matchingRange) {
      const available = set.filter((candidate) => {
        const number = questionNumber(candidate.id);
        return number >= matchingRange.start && number <= matchingRange.end;
      }).length;
      const expected = matchingRange.end - matchingRange.start + 1;
      if (available < expected) reasons.push(`incomplete_listening_range_${matchingRange.start}_${matchingRange.end}`);
    }
  }

  if (item.skill === "writing" && item.question.trim().length < 50) reasons.push("short_writing_prompt");
  if (item.skill === "speaking" && item.question.trim().length < 20) reasons.push("short_speaking_prompt");

  return reasons;
}

const questions = readImportedQuestions();
const entries: ReportEntry[] = [];
const summary: Record<Skill, { total: number; ready: number; blocked: number }> = {
  reading: { total: 0, ready: 0, blocked: 0 },
  listening: { total: 0, ready: 0, blocked: 0 },
  writing: { total: 0, ready: 0, blocked: 0 },
  speaking: { total: 0, ready: 0, blocked: 0 },
};

for (const question of questions) {
  summary[question.skill].total += 1;
  const reasons = readinessReasons(question, questions);
  if (reasons.length) {
    summary[question.skill].blocked += 1;
    entries.push({ id: question.id, skill: question.skill, reasons });
  } else {
    summary[question.skill].ready += 1;
  }
}

const report = {
  generatedAt: new Date().toISOString(),
  totalImported: questions.length,
  summary,
  blockedCount: entries.length,
  blocked: entries,
};

fs.mkdirSync(reportDir, { recursive: true });
const reportPath = path.join(reportDir, "ielts-practice-readiness-report.json");
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + "\n");

if (fs.existsSync(externalReportDir)) {
  fs.writeFileSync(path.join(externalReportDir, "ielts-practice-readiness-report.json"), JSON.stringify(report, null, 2) + "\n");
}

console.log(`IELTS practice readiness report written: ${reportPath}`);
console.log(JSON.stringify({ totalImported: report.totalImported, summary: report.summary, blockedCount: report.blockedCount }, null, 2));

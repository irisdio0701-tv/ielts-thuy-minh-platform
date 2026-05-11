import fs from "node:fs";
import path from "node:path";
import type { IELTSQuestion } from "../src/modules/question-bank/ieltsQuestionBank";

type QuestionBankFile = IELTSQuestion[] | { questions?: IELTSQuestion[] };

type AuditEntry = {
  id: string;
  skill: string;
  taskType: string;
  classification: string;
  confidence: number;
  reasons: string[];
  missingFields: string[];
  sourceFile?: string;
};

type AuditReport = {
  generatedAt: string;
  entries: AuditEntry[];
};

type PublishManifestEntry = {
  id: string;
  skill: string;
  taskType: string;
  sourceFile: string;
  confidence: number;
  previousStatus: string;
  newStatus: string;
  action: "dry_run_publish" | "published";
  reason: string;
};

const args = new Set(process.argv.slice(2));
const execute = args.has("--execute");
const root = process.cwd();
const reportsRoot = path.join(root, "reports");
const auditPath = path.join(reportsRoot, "ielts-content-audit.json");
const backupRoot = path.join(reportsRoot, "backups");
const publishCandidatesPath = path.join(reportsRoot, "publish-candidates.json");
const manifestPath = path.join(root, "PUBLISH_MANIFEST.md");

function readJson<T>(filePath: string): T {
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
}

function writeJson(filePath: string, data: unknown) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + "\n", "utf8");
}

function asQuestionArray(data: QuestionBankFile): IELTSQuestion[] {
  if (Array.isArray(data)) return data;
  return data.questions ?? [];
}

function replaceQuestionArray(data: QuestionBankFile, questions: IELTSQuestion[]): QuestionBankFile {
  if (Array.isArray(data)) return questions;
  return { ...data, questions };
}

function backupSourceFiles(files: string[]) {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupDir = path.join(backupRoot, `ielts-publish-backup-${stamp}`);
  fs.mkdirSync(backupDir, { recursive: true });
  for (const file of files) {
    const relative = path.relative(root, file).replace(/[:]/g, "");
    const target = path.join(backupDir, relative);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(file, target);
  }
  return backupDir;
}

function isPublishCandidate(entry: AuditEntry) {
  return (
    entry.classification === "KEEP"
    && entry.confidence >= 0.9
    && entry.missingFields.length === 0
    && Boolean(entry.sourceFile)
  );
}

function writeManifest(entries: PublishManifestEntry[], mode: string, backupDir?: string) {
  const lines = [
    "# IELTS Publish Manifest",
    "",
    `Generated at: ${new Date().toISOString()}`,
    `Mode: ${mode}`,
    backupDir ? `Backup: ${backupDir}` : "Backup: not required for dry run",
    "",
    `Total published candidates: ${entries.length}`,
    "",
    ...entries.map((entry) => [
      `## ${entry.id}`,
      `- Skill: ${entry.skill}`,
      `- Task type: ${entry.taskType}`,
      `- Confidence: ${entry.confidence.toFixed(2)}`,
      `- Action: ${entry.action}`,
      `- Status: ${entry.previousStatus} -> ${entry.newStatus}`,
      `- Source file: ${entry.sourceFile}`,
      `- Reason: ${entry.reason}`,
      "",
    ].join("\n")),
  ];
  fs.writeFileSync(manifestPath, lines.join("\n"), "utf8");
}

function main() {
  if (!fs.existsSync(auditPath)) {
    throw new Error(`Audit report not found. Run content:audit:ielts first: ${auditPath}`);
  }

  const audit = readJson<AuditReport>(auditPath);
  const candidates = audit.entries.filter(isPublishCandidate);
  writeJson(publishCandidatesPath, candidates);

  const manifest: PublishManifestEntry[] = [];
  if (!execute || candidates.length === 0) {
    for (const entry of candidates) {
      manifest.push({
        id: entry.id,
        skill: entry.skill,
        taskType: entry.taskType,
        sourceFile: entry.sourceFile ?? "unknown",
        confidence: entry.confidence,
        previousStatus: "unknown",
        newStatus: "published_verified_ielts",
        action: "dry_run_publish",
        reason: "Deterministic IELTS classifier returned KEEP with high confidence and no missing fields.",
      });
    }
    writeManifest(manifest, execute ? "execute_no_candidates" : "dry_run");
    console.log(JSON.stringify({ mode: execute ? "execute_no_candidates" : "dry_run", candidates: candidates.length, publishCandidatesPath, manifestPath }, null, 2));
    return;
  }

  const files = Array.from(new Set(candidates.map((entry) => entry.sourceFile).filter((file): file is string => Boolean(file))));
  const backupDir = backupSourceFiles(files);
  const entriesByFile = new Map<string, Map<string, AuditEntry>>();
  for (const entry of candidates) {
    if (!entry.sourceFile) continue;
    const byId = entriesByFile.get(entry.sourceFile) ?? new Map<string, AuditEntry>();
    byId.set(entry.id, entry);
    entriesByFile.set(entry.sourceFile, byId);
  }

  for (const [file, entriesById] of entriesByFile) {
    const raw = readJson<QuestionBankFile>(file);
    const questions = asQuestionArray(raw);
    const nextQuestions = questions.map((question) => {
      const entry = entriesById.get(question.id);
      if (!entry) return question;
      const previousStatus = question.status ?? "";
      manifest.push({
        id: question.id,
        skill: entry.skill,
        taskType: entry.taskType,
        sourceFile: file,
        confidence: entry.confidence,
        previousStatus,
        newStatus: "published_verified_ielts",
        action: "published",
        reason: "Deterministic IELTS classifier returned KEEP with high confidence and no missing fields.",
      });
      return { ...question, status: "published_verified_ielts" };
    });
    writeJson(file, replaceQuestionArray(raw, nextQuestions));
  }

  writeManifest(manifest, "execute", backupDir);
  console.log(JSON.stringify({ mode: "execute", published: manifest.length, backupDir, publishCandidatesPath, manifestPath }, null, 2));
}

main();

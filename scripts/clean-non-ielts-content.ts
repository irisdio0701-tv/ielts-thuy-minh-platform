import fs from "node:fs";
import path from "node:path";
import type { IELTSQuestion } from "../src/modules/question-bank/ieltsQuestionBank";

type QuestionBankFile = IELTSQuestion[] | { questions?: IELTSQuestion[] };

type AuditEntry = {
  id: string;
  classification: "KEEP" | "KEEP_NEEDS_REVIEW" | "BLOCK" | "DELETE_CANDIDATE" | "ARCHIVE_INSTEAD_OF_DELETE" | "UNKNOWN_REVIEW_REQUIRED";
  confidence: number;
  reasons: string[];
  missingFields: string[];
  recommendedAction: string;
  safeToHardDelete: boolean;
  linkedAttemptCount: number;
  sourceFile?: string;
};

type AuditReport = {
  generatedAt: string;
  entries: AuditEntry[];
};

type ManifestEntry = {
  id: string;
  sourceFile: string;
  previousStatus: string;
  newStatus?: string;
  action: "dry_run" | "quarantined" | "blocked" | "needs_review" | "hard_deleted" | "kept";
  reason: string;
  confidence: number;
  safeToHardDelete: boolean;
  linkedAttemptCount: number;
};

const args = new Set(process.argv.slice(2));
const execute = args.has("--execute");
const hardDelete = args.has("--hard-delete");
const root = process.cwd();
const reportsRoot = path.join(root, "reports");
const auditPath = path.join(reportsRoot, "ielts-content-audit.json");
const backupRoot = path.join(reportsRoot, "backups");
const manifestPath = path.join(reportsRoot, "deletion-manifest.json");
const dryManifestPath = path.join(reportsRoot, "deletion-manifest.dry-run.json");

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
  const backupDir = path.join(backupRoot, `ielts-clean-backup-${stamp}`);
  fs.mkdirSync(backupDir, { recursive: true });
  for (const file of files) {
    const relative = path.relative(root, file).replace(/[:]/g, "");
    const target = path.join(backupDir, relative);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(file, target);
  }
  return backupDir;
}

function statusFor(entry: AuditEntry) {
  if (entry.classification === "DELETE_CANDIDATE") return "blocked_non_ielts_quarantine";
  if (entry.classification === "ARCHIVE_INSTEAD_OF_DELETE") return "archived_non_ielts_historical";
  if (entry.classification === "BLOCK") return "blocked_needs_human_review";
  if (entry.classification === "UNKNOWN_REVIEW_REQUIRED") return "needs_review_unknown_ielts_alignment";
  return undefined;
}

function actionFor(entry: AuditEntry, willDelete: boolean): ManifestEntry["action"] {
  if (willDelete) return "hard_deleted";
  if (entry.classification === "DELETE_CANDIDATE") return "quarantined";
  if (entry.classification === "ARCHIVE_INSTEAD_OF_DELETE") return "quarantined";
  if (entry.classification === "BLOCK") return "blocked";
  if (entry.classification === "UNKNOWN_REVIEW_REQUIRED") return "needs_review";
  return "kept";
}

function main() {
  if (!fs.existsSync(auditPath)) {
    throw new Error(`Audit report not found. Run content:audit:ielts first: ${auditPath}`);
  }

  const audit = readJson<AuditReport>(auditPath);
  const actionable = audit.entries.filter((entry) => ["DELETE_CANDIDATE", "ARCHIVE_INSTEAD_OF_DELETE", "BLOCK", "UNKNOWN_REVIEW_REQUIRED"].includes(entry.classification));
  const files = Array.from(new Set(actionable.map((entry) => entry.sourceFile).filter((file): file is string => Boolean(file))));
  const manifest: ManifestEntry[] = [];

  if (!execute) {
    for (const entry of actionable) {
      manifest.push({
        id: entry.id,
        sourceFile: entry.sourceFile ?? "unknown",
        previousStatus: "unknown",
        newStatus: statusFor(entry),
        action: "dry_run",
        reason: entry.reasons.join("; "),
        confidence: entry.confidence,
        safeToHardDelete: entry.safeToHardDelete,
        linkedAttemptCount: entry.linkedAttemptCount,
      });
    }
    writeJson(dryManifestPath, {
      generatedAt: new Date().toISOString(),
      mode: "dry_run",
      sourceAudit: auditPath,
      manifest,
    });
    console.log(JSON.stringify({ mode: "dry_run", actionable: manifest.length, manifestPath: dryManifestPath }, null, 2));
    return;
  }

  const backupDir = backupSourceFiles(files);
  const entriesByFile = new Map<string, Map<string, AuditEntry>>();
  for (const entry of actionable) {
    if (!entry.sourceFile) continue;
    const byId = entriesByFile.get(entry.sourceFile) ?? new Map<string, AuditEntry>();
    byId.set(entry.id, entry);
    entriesByFile.set(entry.sourceFile, byId);
  }

  for (const [file, entriesById] of entriesByFile) {
    const raw = readJson<QuestionBankFile>(file);
    const questions = asQuestionArray(raw);
    const nextQuestions: IELTSQuestion[] = [];
    for (const question of questions) {
      const entry = entriesById.get(question.id);
      if (!entry) {
        nextQuestions.push(question);
        continue;
      }

      const willHardDelete = hardDelete && entry.classification === "DELETE_CANDIDATE" && entry.safeToHardDelete && entry.linkedAttemptCount === 0;
      const previousStatus = question.status ?? "";
      if (willHardDelete) {
        manifest.push({
          id: question.id,
          sourceFile: file,
          previousStatus,
          action: "hard_deleted",
          reason: entry.reasons.join("; "),
          confidence: entry.confidence,
          safeToHardDelete: entry.safeToHardDelete,
          linkedAttemptCount: entry.linkedAttemptCount,
        });
        continue;
      }

      const newStatus = statusFor(entry) ?? previousStatus;
      nextQuestions.push({ ...question, status: newStatus });
      manifest.push({
        id: question.id,
        sourceFile: file,
        previousStatus,
        newStatus,
        action: actionFor(entry, false),
        reason: entry.reasons.join("; "),
        confidence: entry.confidence,
        safeToHardDelete: entry.safeToHardDelete,
        linkedAttemptCount: entry.linkedAttemptCount,
      });
    }
    writeJson(file, replaceQuestionArray(raw, nextQuestions));
  }

  writeJson(manifestPath, {
    generatedAt: new Date().toISOString(),
    mode: hardDelete ? "execute_with_hard_delete" : "execute_soft_quarantine",
    sourceAudit: auditPath,
    backupDir,
    manifest,
  });

  console.log(JSON.stringify({ mode: hardDelete ? "execute_with_hard_delete" : "execute_soft_quarantine", changed: manifest.length, backupDir, manifestPath }, null, 2));
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.stack || error.message : String(error));
  process.exit(1);
}

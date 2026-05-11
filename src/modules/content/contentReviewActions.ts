import fs from "node:fs";
import path from "node:path";
import type { PlatformRole } from "@/modules/auth/permissions";
import type { IELTSQuestion } from "@/modules/question-bank/ieltsQuestionBank";
import { canPublishQuestion, validateQuestionForLifecycle } from "./contentLifecycle";
import { classifyContentItemForIELTS } from "./ieltsContentClassifier";

export type ContentReviewAction =
  | "request_changes"
  | "reject"
  | "archive"
  | "teacher_verify"
  | "mark_student_ready"
  | "publish"
  | "update";

type QuestionBankFile = IELTSQuestion[] | { questions?: IELTSQuestion[] };

export type ContentReviewActionInput = {
  id: string;
  action: ContentReviewAction;
  comment?: string;
  updates?: Partial<Pick<IELTSQuestion,
    "question" | "passage" | "audioScript" | "audioPath" | "audioStatus" | "answer" | "explanation" |
    "blueprint" | "rubric" | "type" | "typeLabel" | "topic" | "subtopic" | "sourcePack" | "level" | "band"
  >>;
};

export type ContentReviewActor = {
  userId: string;
  role: PlatformRole;
};

const allowedUpdateFields = new Set([
  "question",
  "passage",
  "audioScript",
  "audioPath",
  "audioStatus",
  "answer",
  "explanation",
  "blueprint",
  "rubric",
  "type",
  "typeLabel",
  "topic",
  "subtopic",
  "sourcePack",
  "level",
  "band",
]);

function readJson<T>(filePath: string): T {
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
}

function writeJson(filePath: string, data: unknown) {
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

function findQuestionFile(id: string) {
  const importsRoot = path.join(process.cwd(), "data", "imports");
  if (!fs.existsSync(importsRoot)) return null;
  for (const entry of fs.readdirSync(importsRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const filePath = path.join(importsRoot, entry.name, "imported-question-bank.json");
    if (!fs.existsSync(filePath)) continue;
    const data = readJson<QuestionBankFile>(filePath);
    const questions = asQuestionArray(data);
    const index = questions.findIndex((question) => question.id === id);
    if (index >= 0) return { filePath, data, questions, index, importBatch: entry.name };
  }
  return null;
}

function sanitizeUpdates(updates: ContentReviewActionInput["updates"] = {}) {
  const sanitized: Partial<IELTSQuestion> = {};
  for (const [key, value] of Object.entries(updates)) {
    if (!allowedUpdateFields.has(key)) continue;
    (sanitized as Record<string, unknown>)[key] = value;
  }
  return sanitized;
}

function roleCanPromote(action: ContentReviewAction, role: PlatformRole) {
  if (action === "mark_student_ready" || action === "publish") return role === "admin" || role === "super_admin";
  return role === "teacher" || role === "admin" || role === "super_admin";
}

function statusAfterAction(action: ContentReviewAction, question: IELTSQuestion) {
  if (action === "request_changes") return "needs_review";
  if (action === "reject") return "blocked_needs_revision";
  if (action === "archive") return "archived";
  if (action === "teacher_verify") return "teacher_verified";
  if (action === "mark_student_ready") return "student_ready";
  if (action === "publish") return "published";
  return question.status;
}

function appendAuditLog(entry: unknown) {
  const logPath = path.join(process.cwd(), "data", "reviews", "content-review-actions.jsonl");
  fs.mkdirSync(path.dirname(logPath), { recursive: true });
  fs.appendFileSync(logPath, JSON.stringify(entry) + "\n", "utf8");
}

function validatePromotion(action: ContentReviewAction, candidate: IELTSQuestion) {
  const validation = validateQuestionForLifecycle(candidate);
  const classification = classifyContentItemForIELTS(candidate);
  const promotionActions: ContentReviewAction[] = ["teacher_verify", "mark_student_ready", "publish"];
  const errors: string[] = [];

  if (promotionActions.includes(action)) {
    if (!validation.valid) errors.push(...validation.blockingReasons);
    if (["DELETE_CANDIDATE", "ARCHIVE_INSTEAD_OF_DELETE", "UNKNOWN_REVIEW_REQUIRED"].includes(classification.classification)) {
      errors.push(`IELTS classifier blocks promotion: ${classification.classification}`);
    }
    if (action === "publish" && !canPublishQuestion(candidate)) {
      errors.push("Publish gate failed: item must already be teacher_verified, student_ready, or published and pass all validations.");
    }
  }

  return {
    ok: errors.length === 0,
    errors: Array.from(new Set(errors)),
    validation,
    classification,
  };
}

export function runContentReviewAction(input: ContentReviewActionInput, actor: ContentReviewActor) {
  if (!input.id || !input.action) {
    return { ok: false as const, status: 400, error: "Question ID and action are required." };
  }

  if (!roleCanPromote(input.action, actor.role)) {
    return { ok: false as const, status: 403, error: "Your role cannot perform this review action." };
  }

  const found = findQuestionFile(input.id);
  if (!found) return { ok: false as const, status: 404, error: "Question was not found in imported content." };

  const before = found.questions[found.index];
  const candidate: IELTSQuestion = {
    ...before,
    ...sanitizeUpdates(input.updates),
  };
  candidate.status = statusAfterAction(input.action, candidate);

  const promotionCheck = validatePromotion(input.action, candidate);
  if (!promotionCheck.ok) {
    appendAuditLog({
      at: new Date().toISOString(),
      actor,
      questionId: input.id,
      action: input.action,
      comment: input.comment || "",
      outcome: "blocked",
      errors: promotionCheck.errors,
      validation: promotionCheck.validation,
      classification: promotionCheck.classification,
    });
    return { ok: false as const, status: 422, error: "Review action blocked by IELTS validation.", reasons: promotionCheck.errors };
  }

  const nextQuestions = [...found.questions];
  nextQuestions[found.index] = candidate;
  writeJson(found.filePath, replaceQuestionArray(found.data, nextQuestions));

  const auditEntry = {
    at: new Date().toISOString(),
    actor,
    questionId: input.id,
    action: input.action,
    comment: input.comment || "",
    importBatch: found.importBatch,
    sourceFile: found.filePath,
    before: {
      status: before.status,
      question: before.question,
      answer: before.answer,
      explanation: before.explanation,
      sourcePack: before.sourcePack,
    },
    after: {
      status: candidate.status,
      question: candidate.question,
      answer: candidate.answer,
      explanation: candidate.explanation,
      sourcePack: candidate.sourcePack,
    },
    validation: promotionCheck.validation,
    classification: promotionCheck.classification,
  };
  appendAuditLog(auditEntry);

  return {
    ok: true as const,
    questionId: input.id,
    action: input.action,
    status: candidate.status,
    validation: promotionCheck.validation,
    classification: promotionCheck.classification,
    auditLogged: true,
  };
}

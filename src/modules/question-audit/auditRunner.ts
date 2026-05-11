import { prisma } from "@/lib/prisma";

const tableExistenceCache = new Map<string, boolean>();

async function tableExists(tableName: string) {
  const cached = tableExistenceCache.get(tableName);
  if (cached !== undefined) return cached;
  const rows = await prisma.$queryRawUnsafe<{ name: string }[]>(
    "SELECT name FROM sqlite_master WHERE type='table' AND name = ?",
    tableName,
  );
  const exists = rows.length > 0;
  tableExistenceCache.set(tableName, exists);
  return exists;
}

type AuditIssueInput = {
  contentId: string;
  skill: string;
  questionId: string;
  fieldPath: string;
  issueType: string;
  severity: string;
  message: string;
  suggestedFix?: string;
};

function short(value: string | null | undefined) {
  return (value || "").trim();
}

export async function runPersistedQuestionAudit(input: { actorId: string; scope?: string; limit?: number }) {
  if (!(await tableExists("QuestionAuditRun")) || !(await tableExists("QuestionAuditIssue"))) return null;
  if (!(await tableExists("ProdQuestionBankItem"))) {
    const run = await prisma.questionAuditRun.create({
      data: {
        runKey: `question-audit-${Date.now()}`,
        status: "completed",
        scope: input.scope || "question_bank",
        issueCount: 0,
        completedAt: new Date(),
        metadataJson: JSON.stringify({ actorId: input.actorId, warning: "ProdQuestionBankItem table is not migrated." }),
      },
    });
    return { run, createdIssues: [] };
  }

  const questions = await prisma.prodQuestionBankItem.findMany({
    orderBy: { updatedAt: "desc" },
    take: Math.max(1, Math.min(input.limit ?? 500, 5000)),
    select: {
      id: true,
      skill: true,
      questionType: true,
      prompt: true,
      passageId: true,
      audioId: true,
      writingTaskId: true,
      speakingQuestionId: true,
      explanation: true,
      difficulty: true,
      targetBand: true,
      reviewStatus: true,
      publishStatus: true,
    },
  });

  const questionIds = questions.map((question) => question.id);
  const answerKeys = (await tableExists("ProdAnswerKey"))
    ? await prisma.prodAnswerKey.findMany({
        where: { questionId: { in: questionIds } },
        select: { questionId: true, correctAnswer: true, explanation: true, verificationStatus: true },
      })
    : [];
  const keyByQuestion = new Map(answerKeys.map((key) => [key.questionId, key]));
  const issues: AuditIssueInput[] = [];

  for (const question of questions) {
    const answerKey = keyByQuestion.get(question.id);
    if (!short(question.prompt)) {
      issues.push({
        contentId: question.id,
        skill: question.skill,
        questionId: question.id,
        fieldPath: "prompt",
        issueType: "missing_prompt",
        severity: "critical",
        message: "Question prompt is missing.",
        suggestedFix: "Add a clear IELTS-style prompt before review.",
      });
    }
    if (question.skill === "reading" && !question.passageId) {
      issues.push({
        contentId: question.id,
        skill: question.skill,
        questionId: question.id,
        fieldPath: "passageId",
        issueType: "missing_reading_passage",
        severity: "critical",
        message: "Reading question is not linked to a passage.",
        suggestedFix: "Attach an approved Reading passage and evidence map.",
      });
    }
    if (question.skill === "listening" && !question.audioId) {
      issues.push({
        contentId: question.id,
        skill: question.skill,
        questionId: question.id,
        fieldPath: "audioId",
        issueType: "missing_listening_audio",
        severity: "critical",
        message: "Listening question is not linked to audio.",
        suggestedFix: "Attach verified audio, transcript, and answer evidence.",
      });
    }
    if (["reading", "listening"].includes(question.skill) && !answerKey) {
      issues.push({
        contentId: question.id,
        skill: question.skill,
        questionId: question.id,
        fieldPath: "answerKey",
        issueType: "missing_answer_key",
        severity: "critical",
        message: "Objective question has no answer key.",
        suggestedFix: "Create an answer key and send it through teacher/admin verification.",
      });
    }
    if (answerKey && answerKey.verificationStatus !== "teacher_verified" && answerKey.verificationStatus !== "admin_approved" && answerKey.verificationStatus !== "published") {
      issues.push({
        contentId: question.id,
        skill: question.skill,
        questionId: question.id,
        fieldPath: "answerKey.verificationStatus",
        issueType: "unverified_answer_key",
        severity: "high",
        message: "Answer key is not teacher/admin verified.",
        suggestedFix: "Teacher verifies the answer key, then admin approves publishing.",
      });
    }
    if (short(question.explanation).length < 40 && ["reading", "listening"].includes(question.skill)) {
      issues.push({
        contentId: question.id,
        skill: question.skill,
        questionId: question.id,
        fieldPath: "explanation",
        issueType: "weak_explanation",
        severity: "medium",
        message: "Explanation is missing or too short for student review.",
        suggestedFix: "Add evidence-based explanation and distractor notes.",
      });
    }
  }

  const run = await prisma.questionAuditRun.create({
    data: {
      runKey: `question-audit-${Date.now()}`,
      status: "completed",
      scope: input.scope || "question_bank",
      issueCount: issues.length,
      completedAt: new Date(),
      metadataJson: JSON.stringify({ actorId: input.actorId, auditedQuestions: questions.length }),
    },
  });

  const createdIssues = [];
  for (const issue of issues.slice(0, 2000)) {
    createdIssues.push(
      await prisma.questionAuditIssue.create({
        data: {
          auditRunId: run.id,
          contentId: issue.contentId,
          skill: issue.skill,
          questionId: issue.questionId,
          fieldPath: issue.fieldPath,
          issueType: issue.issueType,
          severity: issue.severity,
          message: issue.message,
          suggestedFix: issue.suggestedFix,
          status: "open",
          metadataJson: JSON.stringify({ source: "persisted_question_audit_runner" }),
        },
      }),
    );
  }

  return { run, createdIssues };
}

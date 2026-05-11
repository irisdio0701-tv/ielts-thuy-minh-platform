import { prisma } from "@/lib/prisma";
import type { ContentItem, ContentStatus, Skill } from "@/modules/shared/types";

type PersistedContentItem = {
  id: string;
  contentType: string;
  skill: string;
  title: string;
  topic: string | null;
  difficulty: string | null;
  questionType: string | null;
  publicationStatus: string;
  reviewStatus: string;
  sourceType?: string | null;
  sourceStatus?: string | null;
  sourceAssetId?: string | null;
  evidenceJson?: string | null;
  similarityScore?: number | null;
  copyrightRiskScore?: number | null;
  payloadJson: string;
};

let contentTableExistsCache: boolean | null = null;

async function contentTableExists() {
  if (contentTableExistsCache !== null) return contentTableExistsCache;
  try {
    const rows = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
      "SELECT name FROM sqlite_master WHERE type='table' AND name=?",
      "ContentItem",
    );
    contentTableExistsCache = rows.length > 0;
    return contentTableExistsCache;
  } catch {
    contentTableExistsCache = true;
    return true;
  }
}

function parsePayload(payloadJson: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(payloadJson);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function normalizeSkill(skill: string): Skill {
  if (["reading", "listening", "writing", "speaking", "vocab"].includes(skill)) return skill as Skill;
  return "reading";
}

function normalizeDifficulty(difficulty: string | null): ContentItem["difficulty"] {
  if (difficulty === "medium" || difficulty === "high" || difficulty === "very_high" || difficulty === "mixed") {
    return difficulty;
  }
  return "mixed";
}

export function toWorkflowContentItem(item: PersistedContentItem): ContentItem {
  const payload = parsePayload(item.payloadJson);
  return {
    id: item.id,
    contentType: item.contentType,
    skill: normalizeSkill(item.skill),
    title: item.title,
    topic: item.topic ?? "",
    difficulty: normalizeDifficulty(item.difficulty),
    questionType: item.questionType ?? undefined,
    publicationStatus: item.publicationStatus as ContentStatus,
    reviewStatus: item.reviewStatus as ContentStatus,
    reviewNote: "",
    payload: {
      ...payload,
      sourceType: item.sourceType ?? payload.sourceType,
      sourceStatus: item.sourceStatus ?? payload.sourceStatus,
      sourceAssetId: item.sourceAssetId ?? payload.sourceAssetId,
      evidenceJson: item.evidenceJson ?? payload.evidenceJson,
      similarityScore: item.similarityScore ?? payload.similarityScore,
      copyrightRiskScore: item.copyrightRiskScore ?? payload.copyrightRiskScore,
    },
  };
}

const contentSelect = {
  id: true,
  contentType: true,
  skill: true,
  title: true,
  topic: true,
  difficulty: true,
  questionType: true,
  publicationStatus: true,
  reviewStatus: true,
  sourceType: true,
  sourceStatus: true,
  sourceAssetId: true,
  evidenceJson: true,
  similarityScore: true,
  copyrightRiskScore: true,
  payloadJson: true,
} as const;

export async function getContentForWorkflow(id: string) {
  if (!(await contentTableExists())) return null;
  try {
    const item = await prisma.contentItem.findUnique({ where: { id }, select: contentSelect });
    return item ? toWorkflowContentItem(item) : null;
  } catch {
    return null;
  }
}

export async function listContentForWorkflow(input?: { publicationStatus?: string; take?: number }) {
  if (!(await contentTableExists())) return [];
  try {
    const items = await prisma.contentItem.findMany({
      where: input?.publicationStatus ? { publicationStatus: input.publicationStatus } : undefined,
      orderBy: { updatedAt: "desc" },
      take: input?.take ?? 100,
      select: contentSelect,
    });

    return items.map(toWorkflowContentItem);
  } catch {
    return [];
  }
}

export async function persistContentStatus(input: {
  id: string;
  nextStatus: ContentStatus;
  actorId: string;
  note: string;
}) {
  if (!(await contentTableExists())) return null;

  let existing: { id: string; publicationStatus: string; reviewStatus: string } | null = null;
  try {
    existing = await prisma.contentItem.findUnique({
      where: { id: input.id },
      select: { id: true, publicationStatus: true, reviewStatus: true },
    });
  } catch {
    return null;
  }

  if (!existing) return null;

  const now = new Date();
  const data: Record<string, unknown> = {
    publicationStatus: input.nextStatus,
    reviewStatus: input.nextStatus,
  };

  if (input.nextStatus === "published") {
    data.publishedAt = now;
    data.publishedBy = input.actorId;
  }

  if (input.nextStatus === "archived") {
    data.archivedAt = now;
    data.archivedBy = input.actorId;
  }

  const result = await prisma.$transaction(async (tx) => {
    const updated = await tx.contentItem.update({
      where: { id: input.id },
      data,
      select: {
        id: true,
        contentType: true,
        skill: true,
        title: true,
        topic: true,
        difficulty: true,
        questionType: true,
        publicationStatus: true,
        reviewStatus: true,
        payloadJson: true,
        publishedAt: true,
        publishedBy: true,
        archivedAt: true,
        archivedBy: true,
        updatedAt: true,
      },
    });

    await tx.contentReviewLog.create({
      data: {
        contentId: input.id,
        reviewerId: input.actorId,
        action: input.nextStatus,
        note: input.note,
      },
    });

    const auditLog = await tx.contentAuditLog.create({
      data: {
        contentId: input.id,
        actionType: input.nextStatus,
        oldStatus: existing?.publicationStatus,
        newStatus: input.nextStatus,
        note: input.note,
        payloadJson: JSON.stringify({
          previousReviewStatus: existing?.reviewStatus,
          nextReviewStatus: input.nextStatus,
        }),
      },
    });

    return { updated, auditLog };
  });

  return {
    item: result.updated,
    auditLog: {
      id: result.auditLog.id,
      contentId: result.auditLog.contentId,
      oldStatus: result.auditLog.oldStatus,
      newStatus: result.auditLog.newStatus,
      changedBy: input.actorId,
      changedAt: result.auditLog.createdAt.toISOString(),
      note: result.auditLog.note,
      actionType: result.auditLog.actionType,
    },
  };
}

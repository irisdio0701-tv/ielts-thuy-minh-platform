import { getServerUserId } from "@/lib/auth/serverRole";
import { prisma } from "@/lib/prisma";

const tableExistenceCache = new Map<string, boolean>();

async function tableExists(tableName: string) {
  if (tableExistenceCache.has(tableName)) return tableExistenceCache.get(tableName) as boolean;
  try {
    const rows = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
      "SELECT name FROM sqlite_master WHERE type='table' AND name=?",
      tableName,
    );
    const exists = rows.length > 0;
    tableExistenceCache.set(tableName, exists);
    return exists;
  } catch {
    tableExistenceCache.set(tableName, true);
    return true;
  }
}

async function findManySafely<T>(delegate: any, args: unknown, tableName: string): Promise<T[]> {
  try {
    if (!(await tableExists(tableName))) return [];
    return await delegate.findMany(args as never);
  } catch {
    return [];
  }
}

async function findUniqueSafely<T>(delegate: any, args: unknown, tableName: string): Promise<T | null> {
  try {
    if (!(await tableExists(tableName))) return null;
    return await delegate.findUnique(args as never);
  } catch {
    return null;
  }
}

function parseArray(value: string | null | undefined): unknown[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function parseObject(value: string | null | undefined): Record<string, unknown> {
  if (!value) return {};
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function toIso(value: Date | string | null | undefined) {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : value;
}

export async function getEvidenceCenterView() {
  const userId = getServerUserId();
  const [artifacts, certificates, writingSubmissions, speakingSubmissions, feedback, communityPosts, profile] = await Promise.all([
    userId
      ? findManySafely<{
          id: string;
          artifactType: string;
          title: string;
          privacy: string;
          storagePath: string | null;
          metadataJson: string;
          createdAt: Date;
          updatedAt: Date;
        }>(prisma.portfolioArtifact, { where: { studentId: userId }, orderBy: { updatedAt: "desc" }, take: 50 }, "PortfolioArtifact")
      : Promise.resolve([]),
    userId
      ? findManySafely<{
          id: string;
          certificateKey: string;
          title: string;
          status: string;
          claimType: string;
          verificationUrl: string | null;
          issuedAt: Date | null;
          revokedAt: Date | null;
          metadataJson: string;
          createdAt: Date;
          updatedAt: Date;
        }>(prisma.completionCertificate, { where: { studentId: userId }, orderBy: { updatedAt: "desc" }, take: 50 }, "CompletionCertificate")
      : Promise.resolve([]),
    userId
      ? findManySafely<{
          id: string;
          taskId: string;
          wordCount: number;
          estimatedBand: number | null;
          feedbackSummary: string | null;
          teacherReviewStatus: string;
          submittedAt: Date;
        }>(prisma.prodWritingSubmission, { where: { studentId: userId }, orderBy: { submittedAt: "desc" }, take: 10 }, "ProdWritingSubmission")
      : Promise.resolve([]),
    userId
      ? findManySafely<{
          id: string;
          questionId: string;
          audioUrl: string | null;
          duration: number;
          estimatedBand: number | null;
          feedbackSummary: string | null;
          reviewStatus: string;
          createdAt: Date;
        }>(prisma.prodSpeakingSubmission, { where: { studentId: userId }, orderBy: { createdAt: "desc" }, take: 10 }, "ProdSpeakingSubmission")
      : Promise.resolve([]),
    userId
      ? findManySafely<{
          id: string;
          teacherId: string;
          submissionType: string;
          feedbackText: string;
          visibleToStudent: boolean;
          createdAt: Date;
        }>(prisma.prodTeacherFeedback, { where: { studentId: userId, visibleToStudent: true }, orderBy: { createdAt: "desc" }, take: 20 }, "ProdTeacherFeedback")
      : Promise.resolve([]),
    findManySafely<{
      id: string;
      authorId: string;
      boardKey: string;
      title: string;
      status: string;
      moderationStatus: string;
      metadataJson: string;
      createdAt: Date;
      updatedAt: Date;
    }>(prisma.communityPost, { where: { status: "published", moderationStatus: "approved" }, orderBy: { updatedAt: "desc" }, take: 20 }, "CommunityPost"),
    userId
      ? findUniqueSafely<{
          id: string;
          xp: number;
          level: number;
          streakDays: number;
          badgesJson: string;
          metadataJson: string;
          updatedAt: Date;
        }>(prisma.gamificationProfile, { where: { studentId: userId } }, "GamificationProfile")
      : Promise.resolve(null),
  ]);

  return {
    userId,
    artifacts: artifacts.map((artifact) => ({
      ...artifact,
      metadata: parseObject(artifact.metadataJson),
      createdAt: toIso(artifact.createdAt),
      updatedAt: toIso(artifact.updatedAt),
    })),
    certificates: certificates.map((certificate) => ({
      ...certificate,
      metadata: parseObject(certificate.metadataJson),
      issuedAt: toIso(certificate.issuedAt),
      revokedAt: toIso(certificate.revokedAt),
      createdAt: toIso(certificate.createdAt),
      updatedAt: toIso(certificate.updatedAt),
    })),
    writingSubmissions: writingSubmissions.map((submission) => ({
      ...submission,
      submittedAt: toIso(submission.submittedAt),
    })),
    speakingSubmissions: speakingSubmissions.map((submission) => ({
      ...submission,
      createdAt: toIso(submission.createdAt),
    })),
    feedback: feedback.map((item) => ({
      ...item,
      createdAt: toIso(item.createdAt),
    })),
    communityPosts: communityPosts.map((post) => ({
      ...post,
      metadata: parseObject(post.metadataJson),
      createdAt: toIso(post.createdAt),
      updatedAt: toIso(post.updatedAt),
    })),
    gamification: profile ? {
      ...profile,
      badges: parseArray(profile.badgesJson),
      metadata: parseObject(profile.metadataJson),
      updatedAt: toIso(profile.updatedAt),
    } : null,
  };
}

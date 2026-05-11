import { prisma } from "@/lib/prisma";
import { getServerUserId } from "@/lib/auth/serverRole";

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

export const consentDefinitions = [
  {
    key: "ai_training_data",
    title: "Allow anonymised learning data for AI quality improvement",
    description: "Use anonymised attempts, feedback patterns, and content interactions to improve platform quality.",
  },
  {
    key: "speaking_audio_retention",
    title: "Allow Speaking recording retention for teacher review",
    description: "Store Speaking recordings securely so teachers can review, score, and provide feedback.",
  },
  {
    key: "analytics_personalisation",
    title: "Allow progress analytics and recommendations",
    description: "Use learning activity to build dashboards, study plans, and next-practice recommendations.",
  },
  {
    key: "support_contact",
    title: "Allow support team contact about open requests",
    description: "Permit administrators or support staff to contact you about unresolved platform support issues.",
  },
];

export async function getCurrentUserConsentHistory() {
  const userId = getServerUserId();
  if (!userId || !(await tableExists("PrivacyConsentRecord"))) {
    return { userId, source: "privacy_consent_store_unavailable", latest: {} as Record<string, boolean>, history: [] };
  }

  const history = await prisma.privacyConsentRecord.findMany({
    where: { studentId: userId },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      consentKey: true,
      consentValue: true,
      source: true,
      metadataJson: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  const latest: Record<string, boolean> = {};
  for (const record of history) {
    if (!(record.consentKey in latest)) latest[record.consentKey] = record.consentValue;
  }

  return { userId, source: "production_privacy_consent_store", latest, history };
}

export async function saveCurrentUserConsent(input: {
  consentKey: string;
  consentValue: boolean;
  source?: string;
  metadata?: Record<string, unknown>;
}) {
  const userId = getServerUserId();
  if (!userId) return { ok: false as const, code: "AUTH_REQUIRED", message: "Authentication is required." };
  if (!(await tableExists("PrivacyConsentRecord"))) {
    return {
      ok: false as const,
      code: "CONSENT_STORE_NOT_MIGRATED",
      message: "Privacy consent storage is not migrated yet. Run Prisma migrations before saving consent.",
    };
  }
  if (!consentDefinitions.some((definition) => definition.key === input.consentKey)) {
    return { ok: false as const, code: "INVALID_CONSENT_KEY", message: "The requested consent key is not supported." };
  }

  const record = await prisma.privacyConsentRecord.create({
    data: {
      studentId: userId,
      consentKey: input.consentKey,
      consentValue: input.consentValue,
      source: input.source || "privacy_center",
      metadataJson: JSON.stringify(input.metadata || {}),
    },
  });

  return { ok: true as const, record };
}

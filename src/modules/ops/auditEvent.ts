import { prisma } from "@/lib/prisma";

export type PlatformAuditEventInput = {
  eventType: string;
  actorUserId?: string | null;
  actorRole?: string | null;
  entityType: string;
  entityId?: string | null;
  status?: "started" | "completed" | "failed" | "blocked" | "warning" | string;
  previousStatus?: string | null;
  newStatus?: string | null;
  metadata?: Record<string, unknown>;
  errorMessage?: string | null;
};

function safeJson(value: unknown) {
  try {
    return JSON.stringify(value ?? {});
  } catch {
    return JSON.stringify({ serializationError: true });
  }
}

export async function recordAuditEvent(input: PlatformAuditEventInput) {
  try {
    await prisma.prodAuditLog.create({
      data: {
        actorId: input.actorUserId ?? null,
        action: input.eventType,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        previousStatus: input.previousStatus ?? null,
        newStatus: input.newStatus ?? input.status ?? null,
        reviewerComments: input.errorMessage ?? null,
        payloadJson: safeJson({
          actorRole: input.actorRole ?? null,
          status: input.status ?? null,
          metadata: input.metadata ?? {},
          errorMessage: input.errorMessage ?? null,
        }),
      },
    });
  } catch (error) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("Audit event write failed:", error instanceof Error ? error.message : String(error));
    }
  }
}

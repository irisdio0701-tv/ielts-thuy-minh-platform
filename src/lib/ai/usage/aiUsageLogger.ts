import { prisma } from "@/lib/prisma";

export async function logAIUsage(input: {
  userId?: string | null;
  feature: string;
  provider?: string;
  model?: string;
  inputTokens?: number | null;
  outputTokens?: number | null;
  totalTokens?: number | null;
  estimatedCost?: number | null;
  status: string;
  latencyMs?: number | null;
  errorMessage?: string | null;
}) {
  try {
    await prisma.aIUsageLog.create({
      data: {
        userId: input.userId || null,
        feature: input.feature,
        provider: input.provider || "openai",
        model: input.model || null,
        inputTokens: input.inputTokens ?? null,
        outputTokens: input.outputTokens ?? null,
        totalTokens: input.totalTokens ?? null,
        estimatedCost: input.estimatedCost ?? null,
        status: input.status,
        latencyMs: input.latencyMs ?? null,
        errorMessage: input.errorMessage ? input.errorMessage.slice(0, 1000) : null,
      },
    });
  } catch {
    // Logging must never break the user-facing AI flow. The route still returns the provider result/error.
  } finally {
    await prisma.$disconnect();
  }
}

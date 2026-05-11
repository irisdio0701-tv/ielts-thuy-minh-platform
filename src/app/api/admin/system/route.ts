import { NextResponse } from "next/server";
import { requireAnyRole } from "@/lib/auth/serverRole";
import { ok } from "@/lib/apiResponse";
import { prisma } from "@/lib/prisma";
import { validateStorageConfig } from "@/lib/storage";

function validateEnvironment(env: NodeJS.ProcessEnv) {
  const required = ["DATABASE_URL", "AUTH_SECRET"];
  const optionalProduction = ["STORAGE_PROVIDER", "STORAGE_BUCKET", "CDN_BASE_URL", "MONITORING_DSN", "BACKUP_PROVIDER"];
  return {
    required: required.map((key) => ({ key, configured: Boolean(env[key]) })),
    optionalProduction: optionalProduction.map((key) => ({ key, configured: Boolean(env[key]) })),
    missingRequired: required.filter((key) => !env[key]),
    source: "live_environment_validator",
  };
}

async function checkDatabase() {
  if (!process.env.DATABASE_URL) return { ok: false, status: "missing_database_url" };
  try {
    await prisma.$queryRaw`SELECT 1`;
    return { ok: true, status: "healthy" };
  } catch {
    return { ok: false, status: "unreachable" };
  }
}

export async function GET() {
  const auth = requireAnyRole(["admin", "super_admin"]);
  if (!auth.ok) return auth.response;

  const [database, storage] = await Promise.all([
    checkDatabase(),
    Promise.resolve(validateStorageConfig()),
  ]);

  return NextResponse.json(ok({
    health: {
      environment: process.env.NODE_ENV || "development",
      database,
      storage: {
        ok: storage.ok,
        status: storage.ok ? "configured" : "not_ready",
        errors: storage.errors,
        warnings: storage.warnings,
      },
      worker: {
        ok: Boolean(process.env.WORKER_QUEUE_URL || process.env.UPSTASH_REDIS_REST_URL),
        status: process.env.WORKER_QUEUE_URL || process.env.UPSTASH_REDIS_REST_URL ? "configured" : "not_configured",
      },
      timestamp: new Date().toISOString(),
    },
    envValidation: validateEnvironment(process.env),
    featureFlags: [],
    securityControls: [],
    message: "System status is computed from the current environment and live database/storage checks.",
  }));
}


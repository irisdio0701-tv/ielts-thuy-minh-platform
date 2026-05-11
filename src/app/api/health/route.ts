import { NextResponse } from "next/server";
import { diagnosticsAllowed, publicDiagnostics } from "@/lib/healthDiagnostics";
import { prisma } from "@/lib/prisma";
import { validateStorageConfig } from "@/lib/storage";
import { getProductionReadinessStatus } from "@/modules/production/readiness";

async function checkDatabase() {
  if (!process.env.DATABASE_URL) {
    return { ok: false, status: "missing_database_url" };
  }

  try {
    await prisma.$queryRaw`SELECT 1`;
    return { ok: true, status: "healthy" };
  } catch {
    return { ok: false, status: "unreachable" };
  }
}

export async function GET(request: Request) {
  const database = await checkDatabase();
  const storage = validateStorageConfig();
  const status = database.ok ? (storage.ok ? "healthy" : "degraded") : "unhealthy";
  const includeDiagnostics = diagnosticsAllowed(request);

  return NextResponse.json(
    {
      ok: database.ok,
      service: "IELTS THÙY MINH",
      status,
      checks: {
        database,
        storage: {
          ok: storage.ok,
          status: storage.ok ? "configured" : "not_ready",
          warnings: includeDiagnostics ? storage.warnings : publicDiagnostics(storage.warnings),
          errors: includeDiagnostics ? storage.errors : publicDiagnostics(storage.errors),
        },
      },
      readiness: getProductionReadinessStatus({ includeDiagnostics }),
      timestamp: new Date().toISOString(),
    },
    { status: database.ok ? 200 : 503 },
  );
}

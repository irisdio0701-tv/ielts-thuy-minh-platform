import { NextResponse } from "next/server";
import { ok } from "@/lib/apiResponse";
import { prisma } from "@/lib/prisma";

function providerLabel(databaseUrl: string) {
  if (databaseUrl.startsWith("file:")) return "sqlite_local";
  if (databaseUrl.startsWith("postgres")) return "postgresql";
  if (databaseUrl.startsWith("mysql")) return "mysql";
  return "configured_provider";
}

function diagnosticsAllowed(request: Request) {
  const secret = process.env.HEALTHCHECK_SECRET;
  if (!secret) return false;
  return request.headers.get("x-healthcheck-secret") === secret;
}

export async function GET(request: Request) {
  const databaseUrl = process.env.DATABASE_URL;
  const timestamp = new Date().toISOString();

  if (!databaseUrl) {
    return NextResponse.json(
      ok({
        service: "database",
        status: "missing_database_url",
        provider: "not_configured",
        timestamp,
      }),
      { status: 503 },
    );
  }

  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json(
      ok({
        service: "database",
        status: "healthy",
        provider: providerLabel(databaseUrl),
        timestamp,
      }),
    );
  } catch (error) {
    const payload: Record<string, unknown> = {
      service: "database",
      status: "unreachable",
      provider: providerLabel(databaseUrl),
      timestamp,
    };

    if (diagnosticsAllowed(request)) {
      payload.diagnostic = error instanceof Error ? error.message : "Unknown database connection error";
    }

    return NextResponse.json(ok(payload), { status: 503 });
  }
}

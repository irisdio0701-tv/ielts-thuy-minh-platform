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

function safeSlug(value: string) {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "dataset-export"
  );
}

export async function createMlopsExportRequest(input: {
  name?: string;
  source?: string;
  labelType?: string;
  filters?: Record<string, unknown>;
  createdBy?: string | null;
}) {
  if (!(await tableExists("MlopsDatasetRegistry"))) return null;

  const createdAt = new Date();
  const name = input.name?.trim() || "MLOps training dataset export";
  const datasetId = `mlops_${safeSlug(name)}_${createdAt.getTime()}`;
  const version = `v${createdAt.toISOString().replace(/[-:.TZ]/g, "").slice(0, 14)}`;
  const metadata = {
    ...(input.filters || {}),
    exportStatus: "queued_pending_anonymisation_worker",
    fileAvailable: false,
    requestedBy: input.createdBy || null,
    productionSafety:
      "The export request is persisted only as metadata until a private anonymisation worker and storage target generate the artifact.",
  };

  const row = await prisma.mlopsDatasetRegistry.create({
    data: {
      datasetId,
      name,
      version,
      source: input.source?.trim() || "platform_content_and_submissions",
      labelType: input.labelType?.trim() || "scoring_training_export",
      recordCount: 0,
      exportPath: null,
      anonymised: true,
      status: "queued_pending_worker",
      metadataJson: JSON.stringify(metadata),
    },
  });

  return {
    ...row,
    metadata,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

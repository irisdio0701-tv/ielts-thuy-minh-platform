import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, resolve } from "node:path";

function checksum(path: string) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

const backupDir = resolve(process.cwd(), "backups", "database");

if (!existsSync(backupDir)) {
  throw new Error("No local database backup directory found. Run npm run backup:db first.");
}

const metadataFiles = readdirSync(backupDir)
  .filter((file) => file.endsWith(".json"))
  .map((file) => join(backupDir, file))
  .sort()
  .reverse();

if (!metadataFiles.length) {
  throw new Error("No backup metadata files found. Run npm run backup:db first.");
}

const metadata = JSON.parse(readFileSync(metadataFiles[0], "utf8")) as {
  backupFile: string;
  sizeBytes: number;
  checksumSha256: string;
};

if (!existsSync(metadata.backupFile)) {
  throw new Error(`Backup file missing: ${metadata.backupFile}`);
}

const actualSize = statSync(metadata.backupFile).size;
const actualChecksum = checksum(metadata.backupFile);

if (actualSize !== metadata.sizeBytes || actualChecksum !== metadata.checksumSha256) {
  throw new Error("Latest backup verification failed: size or checksum mismatch.");
}

console.log(
  JSON.stringify(
    {
      ok: true,
      backupFile: metadata.backupFile,
      sizeBytes: actualSize,
      checksumSha256: actualChecksum,
      verifiedAt: new Date().toISOString(),
    },
    null,
    2,
  ),
);

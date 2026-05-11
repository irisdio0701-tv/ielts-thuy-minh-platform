import { copyFileSync, existsSync, mkdirSync, statSync, writeFileSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { basename, join, resolve } from "node:path";

function envFileValue(key: string) {
  const envPath = resolve(process.cwd(), ".env");
  if (!existsSync(envPath)) return "";
  const line = readFileSync(envPath, "utf8")
    .split(/\r?\n/)
    .find((entry) => entry.trim().startsWith(`${key}=`));
  if (!line) return "";
  return line.slice(line.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "");
}

function checksum(path: string) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

function sqlitePathFromUrl(databaseUrl: string) {
  const value = databaseUrl.replace(/^file:/, "");
  return resolve(process.cwd(), "prisma", value);
}

function main() {
  const databaseUrl =
    process.env.BACKUP_DATABASE_URL ||
    process.env.DATABASE_URL ||
    envFileValue("BACKUP_DATABASE_URL") ||
    envFileValue("DATABASE_URL") ||
    "";
  if (!databaseUrl) {
    throw new Error("DATABASE_URL or BACKUP_DATABASE_URL is required before running backup:db.");
  }

  if (!databaseUrl.startsWith("file:")) {
    console.log("Provider database detected. Use provider-native backups or pg_dump as documented.");
    console.log("No destructive action was taken by this script.");
    return;
  }

  const source = sqlitePathFromUrl(databaseUrl);
  if (!existsSync(source)) {
    throw new Error(`SQLite database file not found: ${source}`);
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupDir = resolve(process.cwd(), "backups", "database");
  mkdirSync(backupDir, { recursive: true });

  const backupFile = join(backupDir, `${stamp}-${basename(source)}`);
  copyFileSync(source, backupFile);

  const metadata = {
    source,
    backupFile,
    sizeBytes: statSync(backupFile).size,
    checksumSha256: checksum(backupFile),
    createdAt: new Date().toISOString(),
    retentionDays: Number(process.env.BACKUP_RETENTION_DAYS || 30),
  };

  writeFileSync(`${backupFile}.json`, JSON.stringify(metadata, null, 2));
  console.log(JSON.stringify(metadata, null, 2));
}

main();

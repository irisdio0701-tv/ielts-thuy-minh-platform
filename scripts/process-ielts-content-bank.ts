import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const progressPath = path.join(root, "BATCH_PROGRESS.json");

function run(label: string, command: string, args: string[]) {
  const startedAt = new Date().toISOString();
  const result = spawnSync(command, args, { cwd: root, stdio: "inherit", shell: process.platform === "win32" });
  const finishedAt = new Date().toISOString();
  if (result.status !== 0) {
    throw new Error(`${label} failed with exit code ${result.status ?? "unknown"}`);
  }
  return { label, startedAt, finishedAt, status: "passed" };
}

function main() {
  const steps = [
    run("content:audit:ielts", "npm.cmd", ["run", "content:audit:ielts"]),
    run("content:audit:rws", "npm.cmd", ["run", "content:audit:rws"]),
    run("content:audit:listening", "npm.cmd", ["run", "content:audit:listening"]),
    run("content:clean:ielts:dry", "npm.cmd", ["run", "content:clean:ielts:dry"]),
    run("content:publish:ielts:dry", "npm.cmd", ["run", "content:publish:ielts:dry"]),
  ];

  fs.writeFileSync(progressPath, JSON.stringify({
    generatedAt: new Date().toISOString(),
    mode: "safe_dry_run_pipeline",
    note: "Use execute commands separately after reviewing manifests. This pipeline intentionally avoids hard delete or blind publish.",
    steps,
  }, null, 2) + "\n", "utf8");

  console.log(JSON.stringify({ status: "passed", progressPath }, null, 2));
}

main();

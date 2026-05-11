import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const importRoot = path.join(root, "data", "imports", "ielts-academic-listening-pack-v1");
const publicAudioRoot = path.join(root, "public", "imported", "ielts-academic-listening-pack-v1");

for (const target of [importRoot, publicAudioRoot]) {
  if (fs.existsSync(target)) {
    fs.rmSync(target, { recursive: true, force: true });
    console.log(JSON.stringify({ removed: target }));
  } else {
    console.log(JSON.stringify({ skipped: target, reason: "not_found" }));
  }
}

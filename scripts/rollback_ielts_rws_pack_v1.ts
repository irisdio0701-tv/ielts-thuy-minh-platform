import fs from "node:fs";
import path from "node:path";
const root = process.cwd();
for (const target of [path.join(root, "data", "imports", "ielts-academic-reading-writing-speaking-pack-v1"), path.join(root, "public", "imported", "ielts-academic-reading-writing-speaking-pack-v1")]) {
  if (fs.existsSync(target)) { fs.rmSync(target, { recursive: true, force: true }); console.log(JSON.stringify({ removed: target })); }
  else console.log(JSON.stringify({ skipped: target, reason: "not_found" }));
}
console.log(JSON.stringify({ note: "Rollback removed only ielts_academic_reading_writing_speaking_pack_v1 data/assets. Listening pack data was not touched." }));

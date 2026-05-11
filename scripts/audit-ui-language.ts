import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const roots = ["src/app", "src/components", "src/modules"];
const ignored = ["src/modules/codexPrompts", "node_modules", ".next"];
const vietnamesePattern = /[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđĐ]/;
const roughTerms = ["Làm bài", "Câu hỏi", "Kho câu hỏi", "Giáo viên", "Học viên", "Quản trị", "Chưa hoàn thành", "Tải lên", "Duyệt", "Xuất bản", "Bản nháp"];
const files: string[] = [];

function walk(path: string) {
  if (ignored.some((item) => path.replace(/\\/g, "/").includes(item))) return;
  const stat = statSync(path);
  if (stat.isDirectory()) {
    for (const entry of readdirSync(path)) walk(join(path, entry));
    return;
  }
  if (/\.(ts|tsx|js|jsx)$/.test(path)) files.push(path);
}

for (const root of roots) walk(root);

const findings: string[] = [];
for (const file of files) {
  const lines = readFileSync(file, "utf8").split(/\r?\n/);
  lines.forEach((line, index) => {
    if (vietnamesePattern.test(line) || roughTerms.some((term) => line.includes(term))) {
      findings.push(`${file}:${index + 1}: ${line.trim()}`);
    }
  });
}

if (findings.length) {
  console.error("Suspicious Vietnamese UI strings found:");
  console.error(findings.join("\n"));
  process.exit(1);
}
console.log("No Vietnamese UI strings detected in production-facing source folders.");

import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const importsRoot = path.join(root, "data", "imports");
const backupRoot = path.join(root, "backups", `redundant-instruction-cleanup-${new Date().toISOString().replace(/[:.]/g, "-")}`);
const reportPath = path.join(root, "docs", "redundant_question_instruction_cleanup_report.md");

type Question = {
  id?: string;
  skill?: string;
  question?: string;
  sourcePack?: string;
};

type BankFile = {
  questions?: Question[];
  [key: string]: unknown;
};

const redundantLinePatterns = [
  /^IELTS-style academic practice material\.\s*Not an official IELTS test\.?$/iu,
  /^Questions?\s+\d+(?:\s*[-–]\s*\d+)?\.\s*Complete\b.*\bWrite\b.*$/iu,
  /^(?:.*?\b(?:draft|part\s+\d+|audio plan)\b.*?\.\s*)?Complete (?:the\s+)?(?:[a-z]+\s+){0,3}(?:notes?|form|table|summary|sentences?|sentence|flow-?chart|map|plan|diagram)\.?\s*Write\b.*$/iu,
  /^Complete the (?:notes?|form|table|summary|sentences?|flow-?chart|map|plan|diagram)\.?\s*Write\b.*$/iu,
  /^Write (?:ONE|NO MORE THAN|TWO|THREE|A|AN)\b.*(?:answer|answers).*$/iu,
  /^You should spend about \d+\s+minutes on this task\.\s*Write at least \d+\s+words\.?$/iu,
  /^Write about the following topic\.\s*Give reasons for your answer and include any relevant examples from your own knowledge or experience\.\s*Write at least \d+\s+words\.?$/iu,
  /^You should spend about \d+\s+minutes on this task\.?$/iu,
  /^Write at least \d+\s+words\.?$/iu,
  /^Write about the following topic\.?$/iu,
  /^Give reasons for your answer and include any relevant examples from your own knowledge or experience\.?$/iu,
  /^Visual PNG:\s*\/.*$/iu,
  /^Visual SVG:\s*\/.*$/iu,
  /^Note:\s*These are internal training sections mapped to IELTS Speaking Parts 1,\s*2 and 3\.?$/iu,
  /^These are internal training sections mapped to IELTS Speaking Parts 1,\s*2 and 3\.?$/iu,
];

function compactQuestionText(value: string) {
  const original = value.replace(/\r\n/gu, "\n");
  let prefixCleaned = original.trim();
  const inlinePrefixPatterns = [
    /^(?:part|PART|Part)\s+\d+\s+draft audio plan:\s*/iu,
    /^Draft audio plan:\s*/iu,
    /^[^.]*?\.\s*Complete (?:the\s+)?(?:[a-z]+\s+){0,3}(?:notes?|form|table|summary|sentences?|sentence|flow-?chart|map|plan|diagram|entry)\.?\s*/iu,
    /^(?:Part|PART)\s+\d+\.\s*Complete\b.*?Write\b[^.]*\.\s*/u,
    /^Questions?\s+\d+(?:\s*[-–]\s*\d+)?\.\s*Complete\b.*?\bWrite\b[^.]*\.\s*/iu,
    /^(?:Question\s+\d+\.\s*)?(?:.*?\b(?:draft|part\s+\d+|audio plan)\b.*?\.\s*)?Complete (?:the\s+)?(?:[a-z]+\s+){0,3}(?:notes?|form|table|summary|sentences?|sentence|flow-?chart|map|plan|diagram)\.?\s*Write\b[^.]*\.\s*/iu,
    /^(?:Question\s+\d+\.\s*)?Complete (?:the\s+)?(?:[a-z]+\s+){0,3}(?:notes?|form|table|summary|sentences?|sentence|flow-?chart|map|plan|diagram)\.?\s*/iu,
    /^(?:Question\s+\d+\.\s*)?Write (?:ONE|NO MORE THAN|TWO|THREE|A|AN)\b[^.]*\.\s*/iu,
  ];
  for (const pattern of inlinePrefixPatterns) {
    let changed = true;
    while (changed) {
      const candidate = prefixCleaned.replace(pattern, "").trim();
      changed = Boolean(candidate && candidate !== prefixCleaned);
      if (changed) prefixCleaned = candidate;
    }
  }

  const lines = prefixCleaned.split("\n");
  const kept = lines.filter((line) => {
    const trimmed = line.trim();
    if (!trimmed) return true;
    return !redundantLinePatterns.some((pattern) => pattern.test(trimmed));
  });
  let cleaned = kept.join("\n")
    .replace(/\n{3,}/gu, "\n\n")
    .replace(/[ \t]+\n/gu, "\n")
    .trim();

  if (!cleaned) cleaned = original.trim();
  return cleaned;
}

function countBySkill(target: Record<string, number>, skill = "unknown") {
  target[skill] = (target[skill] || 0) + 1;
}

function main() {
  const changedBySkill: Record<string, number> = {};
  const scannedBySkill: Record<string, number> = {};
  const changedByPack: Record<string, number> = {};
  const examples: Array<{ id?: string; skill?: string; before: string; after: string }> = [];
  let filesScanned = 0;
  let filesChanged = 0;
  let questionsScanned = 0;
  let questionsChanged = 0;

  if (!fs.existsSync(importsRoot)) {
    throw new Error(`Imports root not found: ${importsRoot}`);
  }

  for (const entry of fs.readdirSync(importsRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const filePath = path.join(importsRoot, entry.name, "imported-question-bank.json");
    if (!fs.existsSync(filePath)) continue;
    filesScanned += 1;
    const data = JSON.parse(fs.readFileSync(filePath, "utf8")) as BankFile;
    if (!Array.isArray(data.questions)) continue;
    let fileChanged = false;

    for (const question of data.questions) {
      questionsScanned += 1;
      countBySkill(scannedBySkill, question.skill);
      if (typeof question.question !== "string") continue;
      const before = question.question;
      const after = compactQuestionText(before);
      if (after !== before.trim()) {
        question.question = after;
        fileChanged = true;
        questionsChanged += 1;
        countBySkill(changedBySkill, question.skill);
        changedByPack[entry.name] = (changedByPack[entry.name] || 0) + 1;
        if (examples.length < 12) {
          examples.push({ id: question.id, skill: question.skill, before: before.slice(0, 240), after: after.slice(0, 240) });
        }
      }
    }

    if (fileChanged) {
      const backupPath = path.join(backupRoot, entry.name, "imported-question-bank.json");
      fs.mkdirSync(path.dirname(backupPath), { recursive: true });
      fs.copyFileSync(filePath, backupPath);
      fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + "\n", "utf8");
      filesChanged += 1;
    }
  }

  const report = [
    "# Redundant Question Instruction Cleanup Report",
    "",
    `Generated at: ${new Date().toISOString()}`,
    "",
    "## Purpose",
    "",
    "Removed repeated group-level instructions from individual question text where those instructions are already shown at the section/task/group level or preserved in blueprint/rubric metadata.",
    "",
    "## Safety",
    "",
    "- Answer keys were not changed.",
    "- Model answers were not changed.",
    "- Passages/transcripts/audio paths were not changed.",
    "- Evidence/blueprint/rubric fields were not changed.",
    "- Backups were created before writing changed bank files.",
    "",
    "## Summary",
    "",
    `- Files scanned: ${filesScanned}`,
    `- Files changed: ${filesChanged}`,
    `- Questions scanned: ${questionsScanned}`,
    `- Questions cleaned: ${questionsChanged}`,
    `- Backup folder: \`${backupRoot}\``,
    "",
    "## Scanned by skill",
    "",
    "```json",
    JSON.stringify(scannedBySkill, null, 2),
    "```",
    "",
    "## Cleaned by skill",
    "",
    "```json",
    JSON.stringify(changedBySkill, null, 2),
    "```",
    "",
    "## Cleaned by pack",
    "",
    "```json",
    JSON.stringify(changedByPack, null, 2),
    "```",
    "",
    "## Examples",
    "",
    "```json",
    JSON.stringify(examples, null, 2),
    "```",
  ].join("\n");

  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  fs.writeFileSync(reportPath, report + "\n", "utf8");
  console.log(JSON.stringify({ ok: true, filesScanned, filesChanged, questionsScanned, questionsChanged, scannedBySkill, changedBySkill, changedByPack, backupRoot, reportPath }, null, 2));
}

main();

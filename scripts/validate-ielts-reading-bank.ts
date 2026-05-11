import fs from "node:fs";
import path from "node:path";
const packFile = path.join(process.cwd(), "data", "imports", "codex-original-reading-pack", "imported-question-bank.json");
const reportDir = path.join(process.cwd(), "reports");
const reportFile = path.join(reportDir, "generated-reading-validation-report.json");
const validTypes = new Set(["true_false_not_given","yes_no_not_given","matching_headings","matching_information","matching_features","matching_sentence_endings","sentence_completion","summary_completion","note_completion","table_completion","flow_chart_completion","diagram_label_completion","short_answer","multiple_choice"]);
function words(text: string) { return String(text || "").trim().split(/\s+/).filter(Boolean).length; }
function hasPlaceholder(text: string) { return /placeholder|lorem ipsum|coming soon|sample question only|todo|dummy/i.test(String(text || "")); }
const pack = JSON.parse(fs.readFileSync(packFile, "utf8"));
const questions = Array.isArray(pack.questions) ? pack.questions : [];
const results = questions.map((item: any) => {
  const reasons: string[] = [];
  const passage = String(item.passage || "");
  const wordCount = words(passage);
  if (item.skill !== "reading") reasons.push("not_reading_skill");
  if (!validTypes.has(String(item.type || ""))) reasons.push("invalid_ielts_reading_task_type");
  if (!item.passageTitle) reasons.push("missing_passage_title");
  if (wordCount < 430) reasons.push("passage_too_short_for_academic_reading");
  if (!/[A-G]\./.test(passage)) reasons.push("missing_labelled_paragraphs");
  if (!item.question || words(item.question) < 8) reasons.push("question_too_short");
  if (!item.answer) reasons.push("missing_answer");
  if (!item.explanation || words(item.explanation) < 12) reasons.push("weak_explanation");
  if (!item.evidence || words(item.evidence) < 4) reasons.push("missing_evidence");
  if (!item.evidenceParagraph || !/^[A-G]$/.test(String(item.evidenceParagraph))) reasons.push("missing_paragraph_reference");
  if (!item.instruction || !/write|choose|answer|complete|statements/i.test(String(item.instruction))) reasons.push("missing_ielts_instruction");
  if (!item.scoreRule) reasons.push("missing_score_rule");
  if (hasPlaceholder([item.question, item.passage, item.explanation, item.answer].join("\n"))) reasons.push("placeholder_content_detected");
  if (/PTE|TOEFL|TOEIC|Duolingo/i.test([item.question, item.rubric, item.blueprint, item.typeLabel].join(" "))) reasons.push("non_ielts_marker_detected");
  return { id: item.id, valid: reasons.length === 0, reasons, wordCount, status: item.status, type: item.type, passageTitle: item.passageTitle };
});
const summary = { generatedAt: new Date().toISOString(), total: results.length, valid: results.filter((item: any) => item.valid).length, invalid: results.filter((item: any) => !item.valid).length, byReason: results.reduce((acc: Record<string, number>, item: any) => { item.reasons.forEach((reason: string) => acc[reason] = (acc[reason] || 0) + 1); return acc; }, {}), results };
fs.mkdirSync(reportDir, { recursive: true });
fs.writeFileSync(reportFile, JSON.stringify(summary, null, 2));
console.log(JSON.stringify({ reportFile, total: summary.total, valid: summary.valid, invalid: summary.invalid, byReason: summary.byReason }, null, 2));
process.exit(summary.invalid > 0 ? 1 : 0);

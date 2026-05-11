// @ts-nocheck
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { execFileSync } from "node:child_process";

const DISCLAIMER = "IELTS-style academic practice material. Not an official IELTS test.";
const PACK_CODE = "ielts_academic_reading_band65_75_3000_3section_pack_v1";
const PACK_SLUG = "ielts-academic-reading-band65-75-3000-3section-pack-v1";
const EXPECTED_SHA256 = "d3852ab052c405edff5cd734d60eecc2f41fec3a0f3a45813a57613ef5c577de";
const SOURCE_FORMAT_NOTE = "Official IELTS Academic Reading uses 3 sections, 40 questions and 60 minutes. This pack follows a 3-passage/40-question Academic Reading-style practice format.";
const SAFE_FORMAT_NOTE = "IELTS Academic Reading practice format: 3 passages, 40 questions and 60 minutes.";
const ROOT = process.cwd();
const DEFAULT_SOURCE = path.join(ROOT, `${PACK_CODE}.zip`);
const TMP_ROOT = path.join(ROOT, "tmp", "import_reading_band65_75_3000_3section_pack_v1");
const IMPORT_ROOT = path.join(ROOT, "data", "imports", PACK_SLUG);
const REPORT_PATH = path.join(ROOT, "docs", "publish_reading_band65_75_3000_3section_pack_v1_report.md");
const JSON_REPORT_PATH = path.join(ROOT, "reports", "reading-band65-75-3000-3section-import.json");
const IMPORT_EVENTS_PATH = path.join(ROOT, "reports", "monitoring", "content-import-events.jsonl");
const SHARD_TEST_SIZE = 50;

function flag(name: string) {
  return process.argv.includes(`--${name}`);
}

function arg(name: string, fallback = "") {
  const prefix = `--${name}=`;
  const inline = process.argv.find((item) => item.startsWith(prefix));
  if (inline) return inline.slice(prefix.length);
  const index = process.argv.indexOf(`--${name}`);
  if (index >= 0 && process.argv[index + 1] && !process.argv[index + 1].startsWith("--")) return process.argv[index + 1];
  return fallback;
}

function ensureDir(dir: string) {
  fs.mkdirSync(dir, { recursive: true });
}

function writeJson(filePath: string, value: unknown) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function writeText(filePath: string, value: string) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, value, "utf8");
}

function appendEvent(eventType: string, status: string, metadata = {}) {
  ensureDir(path.dirname(IMPORT_EVENTS_PATH));
  fs.appendFileSync(IMPORT_EVENTS_PATH, `${JSON.stringify({
    eventType,
    status,
    entityType: "content_import",
    entityId: PACK_CODE,
    metadata,
    createdAt: new Date().toISOString(),
  })}\n`, "utf8");
}

function psEscape(value: string) {
  return value.replace(/'/gu, "''");
}

function safeRemove(target: string, allowedRoot: string) {
  if (!fs.existsSync(target)) return;
  const resolved = path.resolve(target);
  const allowed = path.resolve(allowedRoot);
  if (resolved !== allowed && !resolved.startsWith(`${allowed}${path.sep}`)) {
    throw new Error(`Refusing to remove unsafe path: ${resolved}`);
  }
  fs.rmSync(resolved, { recursive: true, force: true });
}

async function hashFile(filePath: string) {
  const hash = crypto.createHash("sha256");
  const stream = fs.createReadStream(filePath);
  for await (const chunk of stream) hash.update(chunk);
  return hash.digest("hex");
}

async function readJsonl(filePath: string, onRow: (row: any, line: number) => void | Promise<void>) {
  const input = fs.createReadStream(filePath, { encoding: "utf8" });
  const rl = readline.createInterface({ input, crlfDelay: Infinity });
  let line = 0;
  for await (const raw of rl) {
    line += 1;
    const text = raw.trim();
    if (!text) continue;
    try {
      await onRow(JSON.parse(text), line);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`Invalid JSONL row in ${path.relative(ROOT, filePath)} line ${line}: ${message}`);
    }
  }
}

function extractSource(source: string) {
  if (!fs.existsSync(source)) throw new Error(`Source not found: ${source}`);
  if (fs.statSync(source).isDirectory()) return source;
  if (!source.toLowerCase().endsWith(".zip")) throw new Error(`Source must be a .zip file or extracted directory: ${source}`);
  safeRemove(TMP_ROOT, path.join(ROOT, "tmp"));
  ensureDir(TMP_ROOT);
  execFileSync("powershell", [
    "-NoProfile",
    "-ExecutionPolicy",
    "Bypass",
    "-Command",
    `Expand-Archive -LiteralPath '${psEscape(source)}' -DestinationPath '${psEscape(TMP_ROOT)}' -Force`,
  ], { stdio: "pipe" });
  const nested = path.join(TMP_ROOT, PACK_CODE);
  return fs.existsSync(nested) ? nested : TMP_ROOT;
}

function required(base: string, rel: string) {
  const full = path.join(base, rel);
  if (!fs.existsSync(full)) throw new Error(`Missing required pack file: ${rel}`);
  return full;
}

function words(text = "") {
  return String(text).trim().split(/\s+/u).filter(Boolean).length;
}

function inc(map: Record<string, number>, key: string, by = 1) {
  map[key] = (map[key] ?? 0) + by;
}

function titleCase(value = "") {
  return String(value)
    .replace(/[_-]+/gu, " ")
    .replace(/\s+/gu, " ")
    .trim()
    .replace(/\b\w/gu, (match) => match.toUpperCase());
}

function safeText(value = "") {
  return String(value)
    .replace(/Official-Style/giu, "IELTS-style")
    .replace(/official_ielts_style/giu, "ielts_style")
    .replace(/Official IELTS Academic Reading uses/giu, "IELTS Academic Reading practice format uses");
}

function unsafeIeltsClaim(value = "") {
  const stripped = String(value)
    .replace(DISCLAIMER, "")
    .replace(/not\s+(?:an\s+)?official\s+ielts\s+(?:test|product|exam|material)/giu, "");
  return /official\s+ielts|cambridge\s+ielts|idp\s+official|british\s+council\s+official/iu.test(stripped);
}

function firstText(...values: unknown[]) {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return safeText(value.trim());
  }
  return "Academic Reading";
}

function optionText(options: unknown) {
  if (!options) return "";
  if (Array.isArray(options)) {
    return options.map((option) => {
      if (typeof option === "string") return option;
      if (option && typeof option === "object") {
        const data = option as Record<string, unknown>;
        return [data.label || data.key, data.text || data.value].filter(Boolean).join(". ");
      }
      return String(option);
    }).filter(Boolean).join("\n");
  }
  if (typeof options === "object") {
    return Object.entries(options as Record<string, unknown>).map(([key, value]) => `${key}. ${String(value)}`).join("\n");
  }
  return String(options);
}

function questionPrompt(row: any) {
  return [row.instruction, row.prompt, optionText(row.options)]
    .map((item) => safeText(String(item || "").trim()))
    .filter(Boolean)
    .join("\n\n");
}

function sectionMeta(row: any) {
  const meta = row.metadata ?? {};
  return {
    code: row.code,
    testCode: row.test_code,
    title: safeText(row.title || row.code),
    sectionNumber: Number(row.section_number),
    passageNumber: Number(row.passage_number || row.section_number),
    questionRange: row.question_range,
    wordCount: Number(row.word_count || words(row.passage_text || row.transcript || "")),
    topic: firstText(meta.domain, row.title),
    subtopic: firstText(meta.phenomenon, meta.concept, `Passage ${row.passage_number || row.section_number}`),
  };
}

function toQuestion(row: any, section: any, answer: any, verification: any, status: string) {
  const evidenceParagraph = safeText(String(verification.evidence_paragraph || "").trim());
  const evidenceText = safeText(String(verification.evidence_text || "").trim());
  const reason = safeText(String(verification.reason || "").trim());
  const mainAnswer = String(answer.answer || "").trim();
  const alternatives = (answer.accepted_answers ?? [])
    .map((item: unknown) => String(item).trim())
    .filter((item: string) => item && item.toLowerCase() !== mainAnswer.toLowerCase());
  return {
    id: row.code,
    skill: "reading",
    level: "high",
    band: "6.5-7.5",
    type: safeText(row.question_type),
    typeLabel: titleCase(row.question_type),
    topic: section.topic,
    subtopic: section.subtopic,
    question: questionPrompt(row),
    passageTitle: section.title,
    passageRef: section.code,
    answer: mainAnswer,
    alternatives,
    explanation: [
      evidenceParagraph ? `Evidence paragraph ${evidenceParagraph}.` : "Evidence paragraph recorded in source verification.",
      reason || "Answer is supported by the source verification record.",
      evidenceText ? `Evidence: ${evidenceText}` : "",
    ].filter(Boolean).join("\n"),
    blueprint: [
      DISCLAIMER,
      `Source pack: ${PACK_CODE}`,
      SAFE_FORMAT_NOTE,
      `Test code: ${row.test_code}`,
      `Section: ${row.section_number}`,
      `Question: ${row.question_number_global}`,
      evidenceParagraph ? `Evidence paragraph: ${evidenceParagraph}` : "Evidence paragraph: provided by verification file",
      "Answer visibility: hidden from learners until submit/review.",
    ].join("\n"),
    rubric: "One mark for a normalized answer matching the accepted answer key. Answer keys remain hidden before submit.",
    pronunciationFocus: [],
    scoreRule: answer.case_sensitive ? "1 point for exact accepted answer; case-sensitive." : "1 point for normalized accepted answer; case-insensitive.",
    status,
    sourcePack: PACK_CODE,
    metadata: {
      testCode: row.test_code,
      sectionNumber: row.section_number,
      questionNumberGlobal: row.question_number_global,
      questionNumberSection: row.question_number_section,
      module: "academic_reading",
      timeAllowedMinutes: 60,
      sectionsPerTest: 3,
      questionsPerTest: 40,
    },
  };
}

function shardIndexForSelectedTest(selectedIndex: number) {
  return Math.floor(selectedIndex / SHARD_TEST_SIZE) + 1;
}

function shardFile(kind: "question" | "passage", index: number) {
  const id = String(index).padStart(4, "0");
  return kind === "question" ? `question-shards/reading-band65-75-3section-${id}.json` : `reading-passage-shards/reading-passages-${id}.json`;
}

async function validatePack(base: string, hash: string, hashMatches: boolean) {
  const files = {
    manifest: required(base, "MANIFEST.json"),
    upstreamValidation: required(base, "validation_report.json"),
    tests: required(base, "reading/tests_all.jsonl"),
    sections: required(base, "reading/sections.jsonl"),
    questions: required(base, "reading/questions.jsonl"),
    answers: required(base, "reading/answer_keys.jsonl"),
    verification: required(base, "reading/verification.jsonl"),
  };
  const errors: string[] = [];
  const warnings: string[] = [];
  const manifest = JSON.parse(fs.readFileSync(files.manifest, "utf8"));
  const upstreamValidation = JSON.parse(fs.readFileSync(files.upstreamValidation, "utf8"));
  if (manifest.source_pack !== PACK_CODE) errors.push(`Manifest source_pack mismatch: ${String(manifest.source_pack)}`);
  if (upstreamValidation.status !== "PASS") errors.push(`Upstream validation status is ${String(upstreamValidation.status)}, expected PASS.`);
  if (!hashMatches) errors.push(`SHA-256 mismatch: ${hash}`);

  const tests = new Map<string, any>();
  const sections = new Map<string, any>();
  const answers = new Map<string, any>();
  const verifications = new Map<string, any>();
  const sectionRowsByTest = new Map<string, number>();
  const questionRowsByTest = new Map<string, number>();
  const questionRowsBySection = new Map<string, number>();
  const questionCodes = new Set<string>();
  const sectionQuestionDistribution: Record<string, number> = {};
  let testsActual = 0;
  let sectionsActual = 0;
  let questionsActual = 0;
  let answerKeysActual = 0;
  let verificationActual = 0;
  let missingAnswers = 0;
  let missingVerification = 0;
  let duplicateQuestionCodes = 0;
  let wordCountMin = Number.POSITIVE_INFINITY;
  let wordCountMax = 0;

  await readJsonl(files.tests, (row) => {
    testsActual += 1;
    const sectionCount = row.total_sections ?? row.sections_count;
    const questionCount = row.total_questions ?? row.questions_count;
    const timingMinutes = row.timing_minutes ?? row.time_allowed_minutes;
    if (tests.has(row.code)) errors.push(`Duplicate test code: ${row.code}`);
    tests.set(row.code, row);
    if (sectionCount !== 3) errors.push(`${row.code} sections_count=${String(sectionCount)}; expected 3.`);
    if (questionCount !== 40) errors.push(`${row.code} questions_count=${String(questionCount)}; expected 40.`);
    if (timingMinutes !== 60) errors.push(`${row.code} time_allowed_minutes=${String(timingMinutes)}; expected 60.`);
    wordCountMin = Math.min(wordCountMin, Number(row.word_count || 0));
    wordCountMax = Math.max(wordCountMax, Number(row.word_count || 0));
    if (Number(row.word_count || 0) < 2150 || Number(row.word_count || 0) > 2750) {
      errors.push(`${row.code} word_count=${row.word_count}; expected 2150-2750.`);
    }
    if (unsafeIeltsClaim(`${row.title} ${row.format_variant ?? ""}`)) {
      warnings.push(`Source metadata for ${row.code} contains unsafe affiliation wording; learner-facing fields are sanitized.`);
    }
  });
  await readJsonl(files.answers, (row) => {
    answerKeysActual += 1;
    const answer = row.answer_key ? { ...row.answer_key, question_code: row.question_code } : row;
    if (answers.has(row.question_code)) errors.push(`Duplicate answer key: ${row.question_code}`);
    if (!String(answer.answer || "").trim() && !(answer.accepted_answers ?? []).length) errors.push(`Empty answer key: ${row.question_code}`);
    answers.set(row.question_code, answer);
  });
  await readJsonl(files.verification, (row) => {
    verificationActual += 1;
    const verification = row.verification ? { ...row.verification, question_code: row.question_code } : row;
    if (verifications.has(row.question_code)) errors.push(`Duplicate verification: ${row.question_code}`);
    if (!String(verification.evidence_text || verification.reason || "").trim()) errors.push(`Empty verification: ${row.question_code}`);
    verifications.set(row.question_code, verification);
  });
  await readJsonl(files.sections, (row) => {
    sectionsActual += 1;
    const range = row.question_range ?? [0, -1];
    const count = Number(range[1]) - Number(range[0]) + 1;
    if (!tests.has(row.test_code)) errors.push(`Section ${row.code} references missing test ${row.test_code}.`);
    if (sections.has(row.code)) errors.push(`Duplicate section code: ${row.code}`);
    if (row.section_number === 1 && count !== 13) errors.push(`${row.code} has ${count} questions; section 1 expected 13.`);
    if (row.section_number === 2 && count !== 13) errors.push(`${row.code} has ${count} questions; section 2 expected 13.`);
    if (row.section_number === 3 && count !== 14) errors.push(`${row.code} has ${count} questions; section 3 expected 14.`);
    if (words(row.passage_text || "") < 120) errors.push(`${row.code} passage is too short.`);
    sections.set(row.code, sectionMeta(row));
    sectionRowsByTest.set(row.test_code, (sectionRowsByTest.get(row.test_code) ?? 0) + 1);
  });
  await readJsonl(files.questions, (row) => {
    questionsActual += 1;
    if (questionCodes.has(row.code)) duplicateQuestionCodes += 1;
    questionCodes.add(row.code);
    const sectionCode = `${row.test_code}-P${row.section_number}`;
    if (!tests.has(row.test_code)) errors.push(`Question ${row.code} references missing test ${row.test_code}.`);
    if (!sections.has(sectionCode)) errors.push(`Question ${row.code} references missing section ${sectionCode}.`);
    if (!answers.has(row.code)) missingAnswers += 1;
    if (!verifications.has(row.code)) missingVerification += 1;
    if (!String(row.prompt || row.instruction || "").trim()) errors.push(`Question ${row.code} has no prompt/instruction.`);
    questionRowsByTest.set(row.test_code, (questionRowsByTest.get(row.test_code) ?? 0) + 1);
    questionRowsBySection.set(sectionCode, (questionRowsBySection.get(sectionCode) ?? 0) + 1);
    inc(sectionQuestionDistribution, String(row.section_number));
  });
  for (const [testCode, count] of sectionRowsByTest) if (count !== 3) errors.push(`${testCode} has ${count} section rows; expected 3.`);
  for (const [testCode, count] of questionRowsByTest) if (count !== 40) errors.push(`${testCode} has ${count} question rows; expected 40.`);
  for (const [sectionCode, count] of questionRowsBySection) {
    const section = sections.get(sectionCode);
    if (!section) continue;
    const expected = section.questionRange[1] - section.questionRange[0] + 1;
    if (count !== expected) errors.push(`${sectionCode} has ${count} question rows; expected ${expected}.`);
  }
  if (missingAnswers) errors.push(`Questions missing answers: ${missingAnswers}`);
  if (missingVerification) errors.push(`Questions missing verification: ${missingVerification}`);
  if (duplicateQuestionCodes) errors.push(`Duplicate question codes: ${duplicateQuestionCodes}`);
  if (testsActual !== 3000) errors.push(`tests_actual=${testsActual}; expected 3000.`);
  if (sectionsActual !== 9000) errors.push(`sections_actual=${sectionsActual}; expected 9000.`);
  if (questionsActual !== 120000) errors.push(`questions_actual=${questionsActual}; expected 120000.`);
  if (answerKeysActual !== 120000) errors.push(`answer_keys_actual=${answerKeysActual}; expected 120000.`);
  if (verificationActual !== 120000) errors.push(`verification_actual=${verificationActual}; expected 120000.`);
  if (sectionQuestionDistribution["1"] !== 39000) errors.push(`section 1 distribution=${sectionQuestionDistribution["1"] ?? 0}; expected 39000.`);
  if (sectionQuestionDistribution["2"] !== 39000) errors.push(`section 2 distribution=${sectionQuestionDistribution["2"] ?? 0}; expected 39000.`);
  if (sectionQuestionDistribution["3"] !== 42000) errors.push(`section 3 distribution=${sectionQuestionDistribution["3"] ?? 0}; expected 42000.`);

  const validation = {
    status: errors.length ? "FAIL" : "PASS",
    errors,
    warnings: [...new Set(warnings)].slice(0, 25),
    sourceHash: hash,
    sourceHashMatches: hashMatches,
    testsActual,
    sectionsActual,
    questionsActual,
    answerKeysActual,
    verificationActual,
    sectionQuestionDistribution,
    missingAnswers,
    missingVerification,
    duplicateQuestionCodes,
    wordCountMin: Number.isFinite(wordCountMin) ? wordCountMin : 0,
    wordCountMax,
  };
  return { validation, tests, sections, answers, verifications, files };
}

function selectTests(tests: Map<string, any>, limit: number, onlyCode: string) {
  const ordered = [...tests.values()].sort((a, b) => String(a.code).localeCompare(String(b.code)));
  const filtered = onlyCode ? ordered.filter((test) => test.code === onlyCode) : ordered;
  if (onlyCode && !filtered.length) throw new Error(`--only-code not found: ${onlyCode}`);
  return limit > 0 ? filtered.slice(0, limit) : filtered;
}

function writeQuestionShard(shardRoot: string, shardIndex: number, questions: any[], generatedAt: string) {
  const rel = shardFile("question", shardIndex);
  writeJson(path.join(shardRoot, rel), {
    generatedAt,
    sourcePack: PACK_CODE,
    disclaimer: DISCLAIMER,
    totalQuestions: questions.length,
    questions,
  });
  const summary = { file: rel, count: questions.length, bySkill: {}, byLevel: {}, byType: {} };
  for (const question of questions) {
    inc(summary.bySkill, question.skill);
    inc(summary.byLevel, question.level);
    inc(summary.byType, question.typeLabel || question.type);
  }
  return summary;
}

async function writeImport(base: string, selectedTests: any[], status: string, sections: Map<string, any>, answers: Map<string, any>, verifications: Map<string, any>) {
  safeRemove(IMPORT_ROOT, path.join(ROOT, "data", "imports"));
  ensureDir(IMPORT_ROOT);
  const generatedAt = new Date().toISOString();
  const selectedIndex = new Map(selectedTests.map((test, index) => [test.code, index]));
  const selectedCodes = new Set(selectedTests.map((test) => test.code));
  const topics = new Set<string>();
  const manifest = {
    generatedAt,
    sourcePack: PACK_CODE,
    disclaimer: DISCLAIMER,
    format: SAFE_FORMAT_NOTE,
    totalQuestions: 0,
    shardCount: 0,
    totals: { bySkill: {}, byLevel: {}, byType: {}, topicCount: 0 },
    shards: [],
  };

  let currentQuestionShard = 0;
  let questionBuffer: any[] = [];
  const flushQuestions = () => {
    if (!questionBuffer.length) return;
    const summary = writeQuestionShard(IMPORT_ROOT, currentQuestionShard, questionBuffer, generatedAt);
    manifest.shards.push(summary);
    manifest.totalQuestions += summary.count;
    for (const [key, value] of Object.entries(summary.bySkill)) inc(manifest.totals.bySkill, key, value as number);
    for (const [key, value] of Object.entries(summary.byLevel)) inc(manifest.totals.byLevel, key, value as number);
    for (const [key, value] of Object.entries(summary.byType)) inc(manifest.totals.byType, key, value as number);
    questionBuffer = [];
  };
  await readJsonl(required(base, "reading/questions.jsonl"), (row) => {
    const index = selectedIndex.get(row.test_code);
    if (index === undefined) return;
    const shardIndex = shardIndexForSelectedTest(index);
    if (currentQuestionShard && shardIndex !== currentQuestionShard) flushQuestions();
    currentQuestionShard = shardIndex;
    const section = sections.get(`${row.test_code}-P${row.section_number}`);
    const answer = answers.get(row.code);
    const verification = verifications.get(row.code);
    if (!section || !answer || !verification) throw new Error(`Validated maps are incomplete for ${row.code}`);
    const item = toQuestion(row, section, answer, verification, status);
    topics.add(item.topic);
    questionBuffer.push(item);
  });
  flushQuestions();
  manifest.shardCount = manifest.shards.length;
  manifest.totals.topicCount = topics.size;
  writeJson(path.join(IMPORT_ROOT, "question-shards-manifest.json"), manifest);
  writeJson(path.join(IMPORT_ROOT, "imported-question-bank.json"), {
    generatedAt,
    sourcePack: PACK_CODE,
    disclaimer: DISCLAIMER,
    format: SAFE_FORMAT_NOTE,
    totalQuestions: manifest.totalQuestions,
    questions: [],
    shardManifest: "question-shards-manifest.json",
  });

  const passageIndex: Record<string, string> = {};
  let currentPassageShard = 0;
  let passageBuffer: Record<string, string> = {};
  const flushPassages = () => {
    if (!Object.keys(passageBuffer).length) return;
    writeJson(path.join(IMPORT_ROOT, shardFile("passage", currentPassageShard)), passageBuffer);
    passageBuffer = {};
  };
  await readJsonl(required(base, "reading/sections.jsonl"), (row) => {
    const index = selectedIndex.get(row.test_code);
    if (index === undefined) return;
    const shardIndex = shardIndexForSelectedTest(index);
    if (currentPassageShard && shardIndex !== currentPassageShard) flushPassages();
    currentPassageShard = shardIndex;
    const rel = shardFile("passage", shardIndex);
    passageIndex[row.code] = rel;
    passageBuffer[row.code] = row.passage_text || row.transcript || "";
  });
  flushPassages();
  writeJson(path.join(IMPORT_ROOT, "reading-passages-index.json"), passageIndex);
  writeJson(path.join(IMPORT_ROOT, "reading-tests.json"), selectedTests.map((test) => ({
    code: test.code,
    title: safeText(test.title).replace(/\bOfficial\b/giu, "IELTS-style"),
    sourcePack: PACK_CODE,
    targetBand: test.target_band_range ?? "6.5-7.5",
    module: "academic",
    timeAllowedMinutes: 60,
    sectionsCount: 3,
    questionsCount: 40,
    wordCount: test.word_count,
    status,
    disclaimer: DISCLAIMER,
    format: SAFE_FORMAT_NOTE,
  })));
  writeJson(path.join(IMPORT_ROOT, "reading-sections-index.json"), [...sections.values()]
    .filter((section) => selectedCodes.has(section.testCode))
    .map((section) => ({ ...section, status, sourcePack: PACK_CODE, disclaimer: DISCLAIMER, format: SAFE_FORMAT_NOTE })));
  const schemaPath = path.join(base, "reading", "schema", "reading_band65_75_3000_3section_schema.json");
  if (fs.existsSync(schemaPath)) fs.copyFileSync(schemaPath, path.join(IMPORT_ROOT, "source-schema.json"));
  writeJson(path.join(IMPORT_ROOT, "source-pack-summary.json"), {
    generatedAt,
    sourcePack: PACK_CODE,
    disclaimer: DISCLAIMER,
    sourcePromptFormatNote: SOURCE_FORMAT_NOTE,
    learnerFacingFormatNote: SAFE_FORMAT_NOTE,
    selectedTests: selectedTests.length,
    selectedSections: Object.keys(passageIndex).length,
    selectedQuestions: manifest.totalQuestions,
    status,
    idempotency: `Reruns replace only ${path.relative(ROOT, IMPORT_ROOT)}.`,
  });
  return {
    generatedAt,
    selectedTests: selectedTests.length,
    selectedSections: Object.keys(passageIndex).length,
    selectedQuestions: manifest.totalQuestions,
    questionShardCount: manifest.shardCount,
    passageShardCount: new Set(Object.values(passageIndex)).size,
  };
}

function writeReport({ mode, source, validation, selectedTests, status, importSummary }: any) {
  const md = [
    "# Reading Band 6.5-7.5 3-Section Pack Import Report",
    "",
    `Generated at: ${new Date().toISOString()}`,
    `Mode: ${mode}`,
    `Source: ${source}`,
    `Source pack: ${PACK_CODE}`,
    `SHA-256: ${validation.sourceHash}`,
    `SHA-256 matches expected: ${validation.sourceHashMatches ? "yes" : "no"}`,
    `Disclaimer: ${DISCLAIMER}`,
    `Format note from source prompt: ${SOURCE_FORMAT_NOTE}`,
    `Learner-facing safe note: ${SAFE_FORMAT_NOTE}`,
    "",
    "## Independent validation",
    "",
    `Status: ${validation.status}`,
    `Tests: ${validation.testsActual}`,
    `Sections/passages: ${validation.sectionsActual}`,
    `Questions: ${validation.questionsActual}`,
    `Answer keys: ${validation.answerKeysActual}`,
    `Verification rows: ${validation.verificationActual}`,
    `Section question distribution: ${JSON.stringify(validation.sectionQuestionDistribution)}`,
    `Missing answers: ${validation.missingAnswers}`,
    `Missing verification: ${validation.missingVerification}`,
    `Duplicate question codes: ${validation.duplicateQuestionCodes}`,
    `Word count min/max: ${validation.wordCountMin}/${validation.wordCountMax}`,
    "",
    "## Import selection",
    "",
    `Selected tests: ${selectedTests.length}`,
    `Selected questions: ${selectedTests.length * 40}`,
    `Requested status: ${status}`,
    "",
    "## Import output",
    "",
    importSummary ? `Import root: ${IMPORT_ROOT}` : "Import root: not written in dry-run mode.",
    importSummary ? `Written tests: ${importSummary.selectedTests}` : "Written tests: 0",
    importSummary ? `Written sections/passages: ${importSummary.selectedSections}` : "Written sections/passages: 0",
    importSummary ? `Written questions: ${importSummary.selectedQuestions}` : "Written questions: 0",
    importSummary ? `Question shards: ${importSummary.questionShardCount}` : "Question shards: 0",
    importSummary ? `Passage shards: ${importSummary.passageShardCount}` : "Passage shards: 0",
    "",
    "## Safety gates",
    "",
    "- This import is Reading-only; it does not create Listening, Writing, Speaking, audio, transcript, AI feedback, or affiliation claims.",
    "- Source affiliation-like metadata is sanitized out of learner-facing question fields.",
    "- Answer keys and explanations remain hidden before submit through existing learner DTO guards.",
    "- Passages are stored in lazy passage shards to avoid loading 9,000 passages by default.",
  ];
  if (validation.errors.length) {
    md.push("", "## Validation errors", "");
    for (const item of validation.errors.slice(0, 500)) md.push(`- ${item}`);
    if (validation.errors.length > 500) md.push(`- ... ${validation.errors.length - 500} more errors omitted from Markdown report; see JSON report.`);
  }
  if (validation.warnings.length) {
    md.push("", "## Validation warnings", "");
    for (const item of validation.warnings) md.push(`- ${item}`);
  }
  writeText(REPORT_PATH, `${md.join("\n")}\n`);
  writeJson(JSON_REPORT_PATH, { generatedAt: new Date().toISOString(), mode, source, sourcePack: PACK_CODE, disclaimer: DISCLAIMER, validation, selectedTests: selectedTests.length, selectedQuestions: selectedTests.length * 40, status, importSummary: importSummary ?? null });
}

async function main() {
  const source = path.resolve(arg("source", DEFAULT_SOURCE));
  const commit = flag("commit") || flag("publish");
  const dryRun = flag("dry-run") || !commit;
  const status = arg("status", flag("publish") ? "published" : "draft").toLowerCase();
  if (!["draft", "published"].includes(status)) throw new Error("--status must be draft or published.");
  const limit = Number(arg("limit", "0"));
  if (!Number.isFinite(limit) || limit < 0) throw new Error("--limit must be a non-negative number.");
  const onlyCode = arg("only-code", "").trim();
  appendEvent("content_import_started", "started", { sourcePack: PACK_CODE, dryRun, status, limit, onlyCode: onlyCode || null });
  const hash = fs.statSync(source).isFile() ? await hashFile(source) : "directory_source_not_hashed";
  const hashMatches = hash === EXPECTED_SHA256 || hash === "directory_source_not_hashed";
  const base = extractSource(source);
  const { validation, tests, sections, answers, verifications } = await validatePack(base, hash, hashMatches);
  const selectedTests = selectTests(tests, Math.trunc(limit), onlyCode);
  let importSummary = null;
  if (validation.status === "PASS" && commit) importSummary = await writeImport(base, selectedTests, status, sections, answers, verifications);
  writeReport({ mode: commit ? "commit" : "dry-run", source, validation, selectedTests, status, importSummary });
  if (validation.status !== "PASS") {
    appendEvent("content_import_failed", "failed", { sourcePack: PACK_CODE, errors: validation.errors.slice(0, 20) });
    process.exitCode = 1;
    return;
  }
  appendEvent("content_import_completed", "success", { sourcePack: PACK_CODE, dryRun: !commit, status, selectedTests: selectedTests.length, selectedQuestions: selectedTests.length * 40, importRoot: commit ? IMPORT_ROOT : null });
  console.log(`${PACK_CODE} validation PASS. ${commit ? "Imported" : "Dry run"} ${selectedTests.length} tests / ${selectedTests.length * 40} questions.`);
  console.log(`Report: ${REPORT_PATH}`);
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  appendEvent("content_import_failed", "failed", { sourcePack: PACK_CODE, errorMessage: message });
  console.error(error instanceof Error && error.stack ? error.stack : message);
  process.exit(1);
});


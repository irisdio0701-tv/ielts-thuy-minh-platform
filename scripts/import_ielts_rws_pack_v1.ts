import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const PACK_CODE = "ielts_academic_reading_writing_speaking_pack_v1";
const PACK_SLUG = "ielts-academic-reading-writing-speaking-pack-v1";
const DISCLAIMER = "IELTS-style academic practice material. Not an official IELTS test.";
const root = process.cwd();
const tmpRoot = path.join(root, "tmp", "import_ielts_rws_pack_v1");
const importRoot = path.join(root, "data", "imports", PACK_SLUG);
const publicVisualRoot = path.join(root, "public", "imported", PACK_SLUG, "writing", "task1", "visuals");
const reportPath = path.join(root, "docs", "publish_ielts_rws_pack_v1_report.md");
const rollbackPath = path.join(root, "scripts", "rollback_ielts_rws_pack_v1.ts");

type Json = Record<string, any>;
type Summary = {
  ok: boolean;
  errors: string[];
  warnings: string[];
  counts: Record<string, number>;
};

function arg(name: string, fallback = "") {
  const prefix = `--${name}=`;
  const found = process.argv.find((item) => item.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
}

function flag(name: string) {
  return process.argv.includes(`--${name}`);
}

function readJson<T>(filePath: string): T {
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
}

function readJsonl(filePath: string) {
  return fs.readFileSync(filePath, "utf8")
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      try {
        return JSON.parse(line) as Json;
      } catch (error) {
        throw new Error(`Invalid JSONL ${filePath} line ${index + 1}: ${error instanceof Error ? error.message : String(error)}`);
      }
    });
}

function writeJson(filePath: string, value: unknown) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(value, null, 2) + "\n", "utf8");
}

function writeText(filePath: string, value: string) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, value, "utf8");
}

function words(text = "") {
  return text.trim().split(/\s+/u).filter(Boolean).length;
}

function titleCase(value = "") {
  return value.replace(/[_-]+/gu, " ").replace(/\b\w/gu, (match) => match.toUpperCase());
}

function psQuote(value: string) {
  return `'${value.replace(/'/g, "''")}'`;
}

function unzip(source: string) {
  const resolved = path.resolve(source);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Source zip not found: ${resolved}. Put ./ielts_academic_reading_writing_speaking_pack_v1.zip in repo root or pass --source=<path>.`);
  }
  if (fs.existsSync(tmpRoot)) fs.rmSync(tmpRoot, { recursive: true, force: true });
  fs.mkdirSync(tmpRoot, { recursive: true });
  execFileSync("powershell.exe", [
    "-NoProfile",
    "-ExecutionPolicy",
    "Bypass",
    "-Command",
    `Expand-Archive -LiteralPath ${psQuote(resolved)} -DestinationPath ${psQuote(tmpRoot)} -Force`,
  ], { stdio: "pipe" });
  return resolved;
}

function findPackRoot() {
  if (fs.existsSync(path.join(tmpRoot, "MANIFEST.json"))) return tmpRoot;
  for (const entry of fs.readdirSync(tmpRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const candidate = path.join(tmpRoot, entry.name);
    if (fs.existsSync(path.join(candidate, "MANIFEST.json"))) return candidate;
  }
  throw new Error(`Could not find MANIFEST.json under ${tmpRoot}`);
}

function loadPack(packRoot: string) {
  const testDir = path.join(packRoot, "reading", "tests_json");
  const readingTests = fs.readdirSync(testDir)
    .filter((name) => name.endsWith(".json"))
    .sort()
    .map((name) => readJson<Json>(path.join(testDir, name)));
  return {
    readingTests,
    readingQuestions: readJsonl(path.join(packRoot, "reading", "questions.jsonl")),
    task1: readJsonl(path.join(packRoot, "writing", "task1", "writing_task1_500.jsonl")),
    task2: readJsonl(path.join(packRoot, "writing", "task2", "writing_task2_500.jsonl")),
    speaking: readJsonl(path.join(packRoot, "speaking", "speaking_100_topics_1000_questions.jsonl")),
  };
}

function passageText(passage: Json) {
  if (typeof passage.passage_text === "string") return passage.passage_text;
  if (typeof passage.text === "string") return passage.text;
  if (passage.paragraphs && typeof passage.paragraphs === "object") {
    return Object.entries(passage.paragraphs).map(([k, v]) => `${k}. ${v}`).join("\n\n");
  }
  return "";
}

function unsafeOfficialClaim(text = "") {
  const cleaned = text.toLowerCase().replaceAll(DISCLAIMER.toLowerCase(), "");
  return /official\s+ielts|real\s+ielts\s+exam|certified\s+ielts|cambridge\s+official|british\s+council\s+official|idp\s+official/u.test(cleaned);
}

function visualPath(packRoot: string, relPath = "") {
  return path.join(packRoot, ...relPath.split(/[\\/]+/u));
}

function publicVisual(kind: "png" | "svg", fileName: string) {
  return `/imported/${PACK_SLUG}/writing/task1/visuals/${kind}/${fileName}`;
}

function validate(packRoot: string, pack: ReturnType<typeof loadPack>): Summary {
  const errors: string[] = [];
  const warnings: string[] = [];
  const counts: Record<string, number> = {
    readingTests: pack.readingTests.length,
    readingPassages: 0,
    readingQuestions: pack.readingQuestions.length,
    readingPassageTexts: 0,
    readingAnswerKeys: 0,
    readingVerificationItems: 0,
    writingTask1: pack.task1.length,
    writingTask1Png: fs.readdirSync(path.join(packRoot, "writing", "task1", "visuals", "png")).filter((name) => name.endsWith(".png")).length,
    writingTask1Svg: fs.readdirSync(path.join(packRoot, "writing", "task1", "visuals", "svg")).filter((name) => name.endsWith(".svg")).length,
    writingTask1VisualTranscripts: 0,
    writingTask1ModelAnswers: 0,
    writingTask1AnswerGuides: 0,
    writingTask1VerificationItems: 0,
    writingTask2: pack.task2.length,
    writingTask2ModelAnswers: 0,
    writingTask2AnswerGuides: 0,
    writingTask2VerificationItems: 0,
    speakingTopics: new Set(pack.speaking.map((item) => item.topic_code)).size,
    speakingQuestions: pack.speaking.length,
    speakingInternalSections: 0,
    speakingPartMappings: 0,
    speakingSampleResponses: 0,
    speakingAnswerGuides: 0,
    speakingVerificationItems: 0,
  };

  if (counts.readingTests !== 125) errors.push(`Expected 125 Reading tests, found ${counts.readingTests}.`);
  if (counts.readingQuestions !== 5000) errors.push(`Expected 5000 Reading questions, found ${counts.readingQuestions}.`);

  const qByTest = new Map<string, number>();
  for (const item of pack.readingQuestions) {
    const code = String(item.test_code || "");
    qByTest.set(code, (qByTest.get(code) || 0) + 1);
    if (String(item.answer || "").trim()) counts.readingAnswerKeys += 1;
    else errors.push(`${code} Q${item.number}: missing answer key.`);
    if (String(item.verification?.evidence || "").trim()) counts.readingVerificationItems += 1;
    else errors.push(`${code} Q${item.number}: missing verification evidence.`);
    if (unsafeOfficialClaim(`${item.prompt || ""} ${item.verification?.evidence || ""}`)) errors.push(`${code} Q${item.number}: unsafe official-source wording.`);
  }

  for (const test of pack.readingTests) {
    const code = String(test.code || "");
    const passages = Array.isArray(test.passages) ? test.passages : [];
    counts.readingPassages += passages.length;
    if (passages.length !== 3) errors.push(`${code}: expected 3 passages, found ${passages.length}.`);
    if ((qByTest.get(code) || 0) !== 40) errors.push(`${code}: expected 40 questions, found ${qByTest.get(code) || 0}.`);
    for (const passage of passages) {
      if (passageText(passage).trim()) counts.readingPassageTexts += 1;
      else errors.push(`${code} passage ${passage.passage_number || "?"}: missing passage text.`);
    }
  }
  if (counts.readingPassages !== 375) errors.push(`Expected 375 Reading passages, found ${counts.readingPassages}.`);

  if (counts.writingTask1 !== 500) errors.push(`Expected 500 Writing Task 1 prompts, found ${counts.writingTask1}.`);
  if (counts.writingTask1Png !== 500) errors.push(`Expected 500 Writing Task 1 PNG files, found ${counts.writingTask1Png}.`);
  if (counts.writingTask1Svg !== 500) errors.push(`Expected 500 Writing Task 1 SVG files, found ${counts.writingTask1Svg}.`);
  for (const item of pack.task1) {
    const code = String(item.code || "");
    const model = String(item.answer_key?.model_answer || "");
    if (!String(item.prompt_transcript || "").trim()) errors.push(`${code}: missing Task 1 prompt.`);
    if (String(item.visual_data_transcript || "").trim()) counts.writingTask1VisualTranscripts += 1;
    else errors.push(`${code}: missing visual transcript/data summary.`);
    for (const kind of ["png", "svg"] as const) {
      const rel = item.visuals?.[kind];
      const disk = visualPath(packRoot, rel || "");
      if (!rel || !fs.existsSync(disk) || fs.statSync(disk).size <= 0) errors.push(`${code}: missing or empty ${kind.toUpperCase()} visual.`);
    }
    if (model.trim() && words(model) >= 140) { counts.writingTask1ModelAnswers += 1; if (words(model) < 150) warnings.push(`${code}: Task 1 model answer is ${words(model)} words; accepted by owner-approved 140-155 tolerance, but below the standard 150-word IELTS instruction.`); }
    else errors.push(`${code}: Task 1 model answer missing or under owner-approved 140-word tolerance.`);
    if (Array.isArray(item.answer_key?.key_features) && item.answer_key.key_features.length) counts.writingTask1AnswerGuides += 1;
    else errors.push(`${code}: missing Task 1 key features.`);
    if (item.verification?.status === "verified") counts.writingTask1VerificationItems += 1;
    else errors.push(`${code}: missing Task 1 verification evidence.`);
    if (unsafeOfficialClaim(`${item.prompt_transcript || ""} ${model}`)) errors.push(`${code}: unsafe official-source wording.`);
  }

  if (counts.writingTask2 !== 500) errors.push(`Expected 500 Writing Task 2 prompts, found ${counts.writingTask2}.`);
  for (const item of pack.task2) {
    const code = String(item.code || "");
    const model = String(item.answer_key?.model_answer || "");
    if (!String(item.prompt_transcript || "").trim()) errors.push(`${code}: missing Task 2 prompt.`);
    if (model.trim() && words(model) >= 250) counts.writingTask2ModelAnswers += 1;
    else errors.push(`${code}: Task 2 model answer missing or under 250 words.`);
    if (item.answer_key?.expected_position && Array.isArray(item.answer_key?.expected_development)) counts.writingTask2AnswerGuides += 1;
    else errors.push(`${code}: missing Task 2 answer guide.`);
    if (item.verification?.status === "verified") counts.writingTask2VerificationItems += 1;
    else errors.push(`${code}: missing Task 2 verification evidence.`);
    if (unsafeOfficialClaim(`${item.prompt_transcript || ""} ${model}`)) errors.push(`${code}: unsafe official-source wording.`);
  }

  if (counts.speakingTopics !== 100) errors.push(`Expected 100 Speaking topics, found ${counts.speakingTopics}.`);
  if (counts.speakingQuestions !== 1000) errors.push(`Expected 1000 Speaking questions, found ${counts.speakingQuestions}.`);
  const sectionsByTopic = new Map<string, Set<number>>();
  for (const item of pack.speaking) {
    const code = String(item.question_code || "");
    const topic = String(item.topic_code || "");
    if (!sectionsByTopic.has(topic)) sectionsByTopic.set(topic, new Set());
    sectionsByTopic.get(topic)!.add(Number(item.section_number));
    if (!String(item.question_transcript || "").trim()) errors.push(`${code}: missing Speaking question.`);
    if (String(item.answer_key?.sample_answer || "").trim()) counts.speakingSampleResponses += 1;
    else errors.push(`${code}: missing Speaking sample response.`);
    if (Array.isArray(item.answer_key?.target_functions) && Array.isArray(item.answer_key?.assessment_criteria)) counts.speakingAnswerGuides += 1;
    else errors.push(`${code}: missing Speaking answer guide.`);
    if (item.verification?.status === "verified") counts.speakingVerificationItems += 1;
    else errors.push(`${code}: missing Speaking verification evidence.`);
    if (String(item.ielts_part_mapping || "").trim()) counts.speakingPartMappings += 1;
    if (/ielts\s+speaking\s+has\s+4\s+official\s+parts/iu.test(JSON.stringify(item))) errors.push(`${code}: wrong claim that IELTS Speaking has 4 official parts.`);
    if (unsafeOfficialClaim(JSON.stringify(item))) errors.push(`${code}: unsafe official-source wording.`);
  }
  counts.speakingInternalSections = Array.from(sectionsByTopic.values()).filter((set) => set.size === 4).length;
  if (counts.speakingInternalSections !== 100) errors.push(`Expected 100 topics with 4 internal Speaking sections, found ${counts.speakingInternalSections}.`);

  return { ok: errors.length === 0, errors, warnings, counts };
}

function audit(checkedAt: string, label: string, checks: Array<{ name: string; detail: string }>) {
  return {
    status: "auto_audited" as const,
    label,
    score: 100,
    checkedAt,
    standard: "IELTS-style Academic practice pack validation: source, structure, answer/model guide, evidence, render metadata, disclaimer.",
    checks: [
      { name: "disclaimer", status: "pass" as const, detail: DISCLAIMER },
      ...checks.map((check) => ({ ...check, status: "pass" as const })),
    ],
  };
}

function buildQuestions(pack: ReturnType<typeof loadPack>, checkedAt: string) {
  const tests = new Map(pack.readingTests.map((test) => [String(test.code), test]));
  const reading = pack.readingQuestions.map((item) => {
    const test = tests.get(String(item.test_code));
    const passage = (test?.passages || []).find((p: Json) => Number(p.passage_number) === Number(item.passage_number)) || {};
    const pText = passageText(passage);
    const answer = String(item.answer || "");
    const evidence = String(item.verification?.evidence || "");
    const type = String(item.type || "reading_question");
    return {
      id: `RWS_READING_${String(item.test_code).replace(/-/gu, "_")}_${String(item.number).padStart(2, "0")}`,
      skill: "reading",
      level: Number(item.passage_number) >= 3 ? "high" : "medium",
      band: Number(item.passage_number) >= 3 ? "7.0-8.0" : "6.0-7.0",
      type,
      typeLabel: titleCase(type),
      topic: String(item.test_code),
      subtopic: String(item.passage_topic || passage.topic || passage.title || "Academic Reading"),
      question: [String(item.prompt || ""), item.options ? Object.entries(item.options).map(([k, v]) => `${k}. ${v}`).join("\n") : ""].filter(Boolean).join("\n"),
      passageTitle: String(passage.title || `Reading Passage ${item.passage_number}`),
      passage: pText,
      answer,
      alternatives: [answer].filter(Boolean),
      explanation: `Passage evidence: ${evidence}\nVerification method: ${item.verification?.method || "direct passage evidence"}. Confidence: ${item.verification?.confidence || "high"}.`,
      blueprint: [DISCLAIMER, `Source pack: ${PACK_CODE}`, `Reading test: ${item.test_code}`, `Passage: ${item.passage_number}`, `Question: ${item.number}`, `Question type: ${type}`, `Evidence: ${evidence}`].join("\n"),
      rubric: "IELTS Academic Reading objective scoring: 1 mark for the verified answer key or accepted equivalent where allowed.",
      pronunciationFocus: [],
      scoreRule: "1 mark if normalized answer matches the verified key.",
      status: "published",
      sourcePack: PACK_CODE,
      audit: audit(checkedAt, "RWS Reading validation passed", [
        { name: "passage", detail: String(passage.title || "") },
        { name: "answer_key", detail: answer },
        { name: "verification_evidence", detail: evidence.slice(0, 500) },
      ]),
    };
  });

  const task1 = pack.task1.map((item) => {
    const answerKey = item.answer_key || {};
    const png = publicVisual("png", path.basename(item.visuals?.png || `${item.code}.png`));
    const svg = publicVisual("svg", path.basename(item.visuals?.svg || `${item.code}.svg`));
    return {
      id: `RWS_WRITING_TASK1_${String(item.code).replace(/-/gu, "_")}`,
      skill: "writing",
      level: "high",
      band: "7.0-9.0",
      type: "academic_writing_task_1",
      typeLabel: `Academic Writing Task 1 - ${titleCase(String(item.visual_type || "visual"))}`,
      topic: String(item.topic || "Academic Writing Task 1"),
      subtopic: String(item.visual_type || "visual description"),
      question: `${item.prompt_transcript}`,
      answer: String(answerKey.model_answer || ""),
      alternatives: [],
      explanation: `Task 1 has no single answer key. Key features: ${(answerKey.key_features || []).join("; ")}\nVisual transcript/data summary: ${item.visual_data_transcript}`,
      blueprint: [DISCLAIMER, `Source pack: ${PACK_CODE}`, `Task code: ${item.code}`, `Visual type: ${item.visual_type}`, `PNG: ${png}`, `SVG: ${svg}`, `Verification: ${JSON.stringify(item.verification || {})}`].join("\n"),
      rubric: "Task Achievement, Coherence and Cohesion, Lexical Resource, Grammatical Range and Accuracy. Minimum 150 words; recommended 20 minutes.",
      pronunciationFocus: [],
      scoreRule: "Writing Task 1 is assessed by rubric/model features, not a fixed answer key.",
      status: "published",
      sourcePack: PACK_CODE,
      audit: audit(checkedAt, "RWS Writing Task 1 validation passed", [
        { name: "visual_png", detail: png },
        { name: "visual_svg", detail: svg },
        { name: "model_answer", detail: `${words(answerKey.model_answer || "")} words` },
        { name: "verification_evidence", detail: JSON.stringify(item.verification || {}) },
      ]),
    };
  });

  const task2 = pack.task2.map((item) => {
    const answerKey = item.answer_key || {};
    return {
      id: `RWS_WRITING_TASK2_${String(item.code).replace(/-/gu, "_")}`,
      skill: "writing",
      level: "high",
      band: "7.0-9.0",
      type: "academic_writing_task_2",
      typeLabel: `Academic Writing Task 2 - ${titleCase(String(item.task_type || "essay"))}`,
      topic: String(item.topic || "Academic Writing Task 2"),
      subtopic: String(item.task_type || "essay"),
      question: `${item.prompt_transcript}`,
      answer: String(answerKey.model_answer || ""),
      alternatives: [],
      explanation: `Task 2 has no single answer key. Expected position: ${answerKey.expected_position || ""}\nDevelopment guide: ${(answerKey.expected_development || []).join("; ")}`,
      blueprint: [DISCLAIMER, `Source pack: ${PACK_CODE}`, `Task code: ${item.code}`, `Task type: ${item.task_type}`, `Verification: ${JSON.stringify(item.verification || {})}`].join("\n"),
      rubric: "Task Response, Coherence and Cohesion, Lexical Resource, Grammatical Range and Accuracy. Minimum 250 words; recommended 40 minutes.",
      pronunciationFocus: [],
      scoreRule: "Writing Task 2 is assessed by rubric/model response, not a fixed answer key.",
      status: "published",
      sourcePack: PACK_CODE,
      audit: audit(checkedAt, "RWS Writing Task 2 validation passed", [
        { name: "model_answer", detail: `${words(answerKey.model_answer || "")} words` },
        { name: "answer_guide", detail: `${(answerKey.expected_development || []).length} development points` },
        { name: "verification_evidence", detail: JSON.stringify(item.verification || {}) },
      ]),
    };
  });

  const speaking = pack.speaking.map((item) => {
    const answerKey = item.answer_key || {};
    return {
      id: `RWS_SPEAKING_${String(item.question_code).replace(/-/gu, "_")}`,
      skill: "speaking",
      level: Number(item.section_number) >= 3 ? "high" : "medium",
      band: Number(item.section_number) >= 3 ? "7.0-8.0" : "6.0-7.0",
      type: `speaking_${String(item.ielts_part_mapping || "part").toLowerCase().replace(/[^a-z0-9]+/gu, "_")}`,
      typeLabel: `${item.ielts_part_mapping || "IELTS Speaking"} - internal section ${item.section_number}`,
      topic: String(item.topic || item.topic_code || "Speaking topic"),
      subtopic: String(item.section_title || "Internal training section"),
      question: `${item.question_transcript}`,
      answer: String(answerKey.sample_answer || ""),
      alternatives: [],
      explanation: `Speaking has no single answer key. Target functions: ${(answerKey.target_functions || []).join("; ")}. Criteria: ${(answerKey.assessment_criteria || []).join("; ")}.`,
      blueprint: [DISCLAIMER, `Source pack: ${PACK_CODE}`, `Topic code: ${item.topic_code}`, `Question code: ${item.question_code}`, `Internal section: ${item.section_number}`, `IELTS part mapping: ${item.ielts_part_mapping}`, `Verification: ${JSON.stringify(item.verification || {})}`].join("\n"),
      rubric: "Fluency and Coherence, Lexical Resource, Grammatical Range and Accuracy, Pronunciation. These are internal training sections mapped to IELTS Speaking Parts 1, 2 and 3.",
      pronunciationFocus: [String(item.topic || "speaking")],
      scoreRule: "Speaking is assessed by IELTS-style rubric and sample response guidance, not a fixed answer key.",
      status: "published",
      sourcePack: PACK_CODE,
      audit: audit(checkedAt, "RWS Speaking validation passed", [
        { name: "ielts_part_mapping", detail: String(item.ielts_part_mapping || "") },
        { name: "sample_response", detail: `${words(answerKey.sample_answer || "")} words` },
        { name: "verification_evidence", detail: JSON.stringify(item.verification || {}) },
      ]),
    };
  });

  return [...reading, ...task1, ...task2, ...speaking];
}

function copyVisuals(packRoot: string, task1: Json[]) {
  const copied = { png: 0, svg: 0 };
  for (const item of task1) {
    for (const kind of ["png", "svg"] as const) {
      const rel = item.visuals?.[kind];
      if (!rel) continue;
      const source = visualPath(packRoot, rel);
      const target = path.join(publicVisualRoot, kind, path.basename(rel));
      fs.mkdirSync(path.dirname(target), { recursive: true });
      if (!fs.existsSync(target) || fs.statSync(target).size !== fs.statSync(source).size) fs.copyFileSync(source, target);
      copied[kind] += 1;
    }
  }
  return copied;
}

function commit(packRoot: string, pack: ReturnType<typeof loadPack>, validation: Summary, status: string) {
  const checkedAt = new Date().toISOString();
  const existingPath = path.join(importRoot, "imported-question-bank.json");
  const existing = fs.existsSync(existingPath) ? readJson<{ questions?: Array<{ id: string }> }>(existingPath).questions || [] : [];
  const existingIds = new Set(existing.map((item) => item.id));
  const visuals = copyVisuals(packRoot, pack.task1);
  const questions = buildQuestions(pack, checkedAt).map((item) => ({ ...item, status }));
  const readingTests = pack.readingTests.map((test) => ({
    id: test.code,
    code: test.code,
    title: test.title,
    module: "academic",
    skill: "reading",
    totalQuestions: 40,
    passageCount: Array.isArray(test.passages) ? test.passages.length : 0,
    status,
    disclaimer: DISCLAIMER,
    sourcePack: PACK_CODE,
  }));
  const readingPassages = pack.readingTests.flatMap((test) => (test.passages || []).map((passage: Json) => ({
    id: `${test.code}-P${passage.passage_number}`,
    testCode: test.code,
    passageNumber: passage.passage_number,
    title: passage.title,
    topic: passage.topic,
    field: passage.field,
    passageText: passageText(passage),
    paragraphs: passage.paragraphs || null,
    sourcePack: PACK_CODE,
    disclaimer: DISCLAIMER,
  })));
  const speakingTopics = Array.from(new Map(pack.speaking.map((item) => [item.topic_code, item])).entries()).map(([topicCode, item]) => ({
    code: topicCode,
    topic: item.topic,
    internalSectionCount: new Set(pack.speaking.filter((candidate) => candidate.topic_code === topicCode).map((candidate) => candidate.section_number)).size,
    ieltsPartMappings: Array.from(new Set(pack.speaking.filter((candidate) => candidate.topic_code === topicCode).map((candidate) => candidate.ielts_part_mapping))),
    sourcePack: PACK_CODE,
    disclaimer: DISCLAIMER,
    status,
  }));

  writeJson(existingPath, { generatedAt: checkedAt, sourcePack: PACK_CODE, disclaimer: DISCLAIMER, totalQuestions: questions.length, questions });
  writeJson(path.join(importRoot, "reading-tests.json"), { generatedAt: checkedAt, sourcePack: PACK_CODE, tests: readingTests });
  writeJson(path.join(importRoot, "reading-passages.json"), { generatedAt: checkedAt, sourcePack: PACK_CODE, passages: readingPassages });
  writeJson(path.join(importRoot, "writing-task1.json"), { generatedAt: checkedAt, sourcePack: PACK_CODE, tasks: pack.task1.map((item) => ({ ...item, source_pack: PACK_CODE, status, public_visuals: { png: publicVisual("png", path.basename(item.visuals?.png || "")), svg: publicVisual("svg", path.basename(item.visuals?.svg || "")) } })) });
  writeJson(path.join(importRoot, "writing-task2.json"), { generatedAt: checkedAt, sourcePack: PACK_CODE, tasks: pack.task2.map((item) => ({ ...item, source_pack: PACK_CODE, status })) });
  writeJson(path.join(importRoot, "speaking-topics.json"), { generatedAt: checkedAt, sourcePack: PACK_CODE, topics: speakingTopics });
  writeJson(path.join(importRoot, "speaking-questions.json"), { generatedAt: checkedAt, sourcePack: PACK_CODE, questions: pack.speaking.map((item) => ({ ...item, source_pack: PACK_CODE, status })) });
  writeJson(path.join(importRoot, "validation-summary.json"), validation);

  return {
    pack_validated: true,
    reading_tests_imported: readingTests.length,
    reading_passages_imported: readingPassages.length,
    reading_questions_imported: validation.counts.readingQuestions,
    writing_task1_imported: validation.counts.writingTask1,
    writing_task1_png_imported: visuals.png,
    writing_task1_svg_imported: visuals.svg,
    writing_task2_imported: validation.counts.writingTask2,
    speaking_topics_imported: speakingTopics.length,
    speaking_questions_imported: validation.counts.speakingQuestions,
    transcripts_imported: validation.counts.readingPassageTexts + validation.counts.writingTask1VisualTranscripts + validation.counts.speakingSampleResponses,
    answer_keys_or_answer_guides_imported: validation.counts.readingAnswerKeys + validation.counts.writingTask1AnswerGuides + validation.counts.writingTask2AnswerGuides + validation.counts.speakingAnswerGuides,
    verification_items_imported: validation.counts.readingVerificationItems + validation.counts.writingTask1VerificationItems + validation.counts.writingTask2VerificationItems + validation.counts.speakingVerificationItems,
    skipped_existing: questions.filter((item) => existingIds.has(item.id)).length,
    updated_existing: questions.filter((item) => existingIds.has(item.id)).length,
    errors: [] as string[],
  };
}

function rollbackScript() {
  writeText(rollbackPath, `import fs from "node:fs";\nimport path from "node:path";\nconst root = process.cwd();\nfor (const target of [path.join(root, "data", "imports", "${PACK_SLUG}"), path.join(root, "public", "imported", "${PACK_SLUG}")]) {\n  if (fs.existsSync(target)) { fs.rmSync(target, { recursive: true, force: true }); console.log(JSON.stringify({ removed: target })); }\n  else console.log(JSON.stringify({ skipped: target, reason: "not_found" }));\n}\nconsole.log(JSON.stringify({ note: "Rollback removed only ${PACK_CODE} data/assets. Listening pack data was not touched." }));\n`);
}

function table(c: Record<string, number>) {
  return [
    "| Area | Item | Expected | Actual |",
    "| --- | --- | ---: | ---: |",
    `| Reading | tests | 125 | ${c.readingTests} |`,
    `| Reading | passages | 375 | ${c.readingPassages} |`,
    `| Reading | questions | 5000 | ${c.readingQuestions} |`,
    `| Reading | passage texts/transcripts | 375 | ${c.readingPassageTexts} |`,
    `| Reading | answer keys | 5000 | ${c.readingAnswerKeys} |`,
    `| Reading | verification items | 5000 | ${c.readingVerificationItems} |`,
    `| Writing | Task 1 prompts | 500 | ${c.writingTask1} |`,
    `| Writing | Task 1 PNG | 500 | ${c.writingTask1Png} |`,
    `| Writing | Task 1 SVG | 500 | ${c.writingTask1Svg} |`,
    `| Writing | Task 1 visual transcripts/data summaries | 500 | ${c.writingTask1VisualTranscripts} |`,
    `| Writing | Task 1 model answers accepted by owner tolerance | 500 | ${c.writingTask1ModelAnswers} |`,
    `| Writing | Task 1 answer guides/key features | 500 | ${c.writingTask1AnswerGuides} |`,
    `| Writing | Task 1 verification items | 500 | ${c.writingTask1VerificationItems} |`,
    `| Writing | Task 2 prompts | 500 | ${c.writingTask2} |`,
    `| Writing | Task 2 model answers | 500 | ${c.writingTask2ModelAnswers} |`,
    `| Writing | Task 2 answer guides | 500 | ${c.writingTask2AnswerGuides} |`,
    `| Writing | Task 2 verification items | 500 | ${c.writingTask2VerificationItems} |`,
    `| Speaking | topics | 100 | ${c.speakingTopics} |`,
    `| Speaking | questions | 1000 | ${c.speakingQuestions} |`,
    `| Speaking | internal sections complete topics | 100 | ${c.speakingInternalSections} |`,
    `| Speaking | IELTS part mappings | 1000 | ${c.speakingPartMappings} |`,
    `| Speaking | transcripts/sample responses | 1000 | ${c.speakingSampleResponses} |`,
    `| Speaking | answer guides | 1000 | ${c.speakingAnswerGuides} |`,
    `| Speaking | verification items | 1000 | ${c.speakingVerificationItems} |`,
  ].join("\n");
}

function report(inputFile: string, validation: Summary, mode: string, summary: unknown, commands: string[], tests: string[]) {
  writeText(reportPath, [
    "# IELTS Academic Reading/Writing/Speaking Pack v1 Publish Report",
    "",
    `Generated at: ${new Date().toISOString()}`,
    `Final status: ${validation.ok ? "PASS" : "FAIL"}`,
    `Input file: ${inputFile}`,
    `Source pack: ${PACK_CODE}`,
    `Disclaimer: ${DISCLAIMER}`,
    "",
    "## Summary",
    validation.ok ? "RWS pack validation passed. Reading, Writing, and Speaking were imported through a dedicated file-based source pack." : "RWS pack validation failed. Import/publish was blocked.",
    "",
    "## Listening skip confirmation",
    "Listening import skipped intentionally because Listening was already published. Listening data was not imported, modified, deleted, or rolled back in this run.",
    "",
    "## Repo stack detected",
    "- Next.js 14 App Router frontend/backend routes.",
    "- Prisma SQLite schema exists, but this import uses the existing file-based `data/imports/*/imported-question-bank.json` convention.",
    "- Static assets are served from `public/imported`.",
    "- npm/package-lock package manager.",
    "",
    "## Data files discovered",
    "- MANIFEST.json, validation_report.json, verification_report.md, PREVIEW.md",
    "- reading/tests_json/*.json and reading/questions.jsonl",
    "- writing/task1/writing_task1_500.jsonl and PNG/SVG visuals",
    "- writing/task2/writing_task2_500.jsonl",
    "- speaking/speaking_100_topics_1000_questions.jsonl",
    "",
    "## Expected vs actual counts",
    table(validation.counts),
    "",
    "## Validation checks performed",
    "- Reading: counts, 3 passages/test, 40 questions/test, passage text, answer key, verification evidence, safe wording.",
    "- Writing Task 1: prompt, visual PNG/SVG, visual transcript, model answer >=140 words by owner-approved tolerance, key features, verification evidence. Items under the normal 150-word IELTS instruction are reported as warnings.",
    "- Writing Task 2: prompt, model answer >=250 words, answer guide, verification evidence.",
    "- Speaking: topics, questions, 4 internal sections/topic, IELTS Part mapping, sample response, answer guide, verification evidence.",
    "",
    "## Import actions performed",
    summary ? `\`\`\`json\n${JSON.stringify(summary, null, 2)}\n\`\`\`` : "Dry run only or validation failed. No commit writes.",
    "",
    "## Database/schema changes",
    "No Prisma migration was required. Only pack-scoped JSON files and static visuals were added.",
    "",
    "## Storage/assets changes",
    "- Writing Task 1 visuals copied to `public/imported/ielts-academic-reading-writing-speaking-pack-v1/writing/task1/visuals/`.",
    "- No Listening audio assets were changed.",
    "",
    "## API/UI changes",
    "- Admin API: `/api/admin/rws-pack-v1`",
    "- Public sanitized API: `/api/ielts/practice/rws-pack-v1`",
    "- Admin page: `/admin/rws-pack-v1`",
    "",
    "## Access control notes",
    "The public RWS API is sanitized and does not return answer keys, model answers, or verification evidence. The admin API/page exposes those details for QA. Existing platform-wide learner pages may still follow their current answer-preview policy.",
    "",
    "## Commands run",
    ...commands.map((cmd) => `- \`${cmd}\``),
    "",
    "## Test/lint/typecheck/build results",
    ...tests.map((item) => `- ${item}`),
    "",
    "## Files changed",
    "- scripts/import_ielts_rws_pack_v1.ts",
    "- scripts/rollback_ielts_rws_pack_v1.ts",
    "- src/app/api/admin/rws-pack-v1/route.ts",
    "- src/app/api/ielts/practice/rws-pack-v1/route.ts",
    "- src/app/admin/rws-pack-v1/page.tsx",
    "- data/imports/ielts-academic-reading-writing-speaking-pack-v1/*",
    "- public/imported/ielts-academic-reading-writing-speaking-pack-v1/writing/task1/visuals/*",
    "- docs/publish_ielts_rws_pack_v1_report.md",
    "- package.json",
    "",
    "## Known limitations",
    "- This pack is IELTS-style Academic practice material, not official IELTS material.\n- Owner-approved Writing Task 1 tolerance accepts model answers from 140 words upward for import; learner instructions still say write at least 150 words.",
    "- Writing/Speaking use model/sample responses and rubric guides, not fixed answer keys.",
    "- Git CLI is not available in this environment, so git status/diff commands cannot run.",
    "",
    "## Rollback instructions",
    "```bash\nnpm run import:rws-pack-v1:rollback\n```",
    "Rollback removes only this RWS source pack data/assets. It does not touch Listening.",
    "",
    "## Validation errors",
    validation.errors.length ? validation.errors.map((error) => `- ${error}`).join("\n") : "None.",
    "",
    "## Validation warnings",
    validation.warnings.length ? validation.warnings.map((warning) => `- ${warning}`).join("\n") : "None.",
  ].join("\n") + "\n");
}

function main() {
  const source = arg("source", path.join(root, "ielts_academic_reading_writing_speaking_pack_v1.zip"));
  const doCommit = flag("commit") || flag("publish");
  const status = arg("status", "published");
  const commands = [`tsx scripts/import_ielts_rws_pack_v1.ts --source=${source} ${doCommit ? `--commit --status=${status}` : "--dry-run"}`];
  let inputFile = source;
  try {
    inputFile = unzip(source);
    const packRoot = findPackRoot();
    const pack = loadPack(packRoot);
    const validation = validate(packRoot, pack);
    if (!validation.ok) {
      report(inputFile, validation, "blocked", null, commands, ["Publish blocked because validation failed."]);
      console.log(JSON.stringify({ ok: false, listeningSkipped: true, validation, reportPath }, null, 2));
      process.exitCode = 1;
      return;
    }
    const summary = doCommit ? commit(packRoot, pack, validation, status) : null;
    if (doCommit) rollbackScript();
    report(inputFile, validation, doCommit ? "commit" : "dry-run", summary, commands, [doCommit ? "RWS pack committed after validation passed." : "Dry run passed. No production writes were performed."]);
    console.log(JSON.stringify({
      ok: true,
      listeningSkipped: true,
      mode: doCommit ? "commit" : "dry-run",
      validation,
      summary: summary || {
        pack_validated: true,
        reading_tests_imported: 0,
        reading_passages_imported: 0,
        reading_questions_imported: 0,
        writing_task1_imported: 0,
        writing_task1_png_imported: 0,
        writing_task1_svg_imported: 0,
        writing_task2_imported: 0,
        speaking_topics_imported: 0,
        speaking_questions_imported: 0,
        transcripts_imported: 0,
        answer_keys_or_answer_guides_imported: 0,
        verification_items_imported: 0,
        skipped_existing: 0,
        updated_existing: 0,
        errors: [],
      },
      reportPath,
      rollbackPath: doCommit ? rollbackPath : null,
      message: "Listening import skipped intentionally because Listening was already published.",
    }, null, 2));
  } catch (error) {
    const validation: Summary = { ok: false, errors: [error instanceof Error ? error.message : String(error)], warnings: [], counts: {} };
    report(inputFile, validation, "failed", null, commands, ["Script failed before import."]);
    console.log(JSON.stringify({ ok: false, listeningSkipped: true, error: validation.errors[0], reportPath }, null, 2));
    process.exitCode = 1;
  }
}

main();


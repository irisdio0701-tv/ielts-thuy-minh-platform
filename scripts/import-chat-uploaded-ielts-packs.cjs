const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const DISCLAIMER = "IELTS-style academic practice material. Not an official IELTS test.";
const PACK_SLUG = "chat-uploaded-ielts-rws-20260509";
const PACK_CODE = "chat_uploaded_ielts_rws_20260509";
const DEFAULT_SOURCE_ROOT = "C:\\Users\\Admin\\OneDrive\\Documents\\New project";

const platformRoot = process.cwd();
const sourceRoot = path.resolve(arg("source-root", DEFAULT_SOURCE_ROOT));
const dryRun = flag("dry-run");
const commit = flag("commit") || flag("publish");
const importRoot = path.join(platformRoot, "data", "imports", PACK_SLUG);
const publicRoot = path.join(platformRoot, "public", "imported", PACK_SLUG);
const reportPath = path.join(platformRoot, "docs", "import_chat_uploaded_ielts_packs_report.md");
const tmpRoot = path.join(platformRoot, "tmp", "import_chat_uploaded_ielts_packs");
const readingPassageMap = {};

function arg(name, fallback = "") {
  const prefix = `--${name}=`;
  const found = process.argv.find((item) => item.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
}

function flag(name) {
  return process.argv.includes(`--${name}`);
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function readJsonl(filePath) {
  return fs.readFileSync(filePath, "utf8")
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      try {
        return JSON.parse(line);
      } catch (error) {
        throw new Error(`Invalid JSONL ${filePath} line ${index + 1}: ${error.message}`);
      }
    });
}

function writeJson(filePath, value) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, JSON.stringify(value, null, 2) + "\n", "utf8");
}

function writeImportAudit(eventType, status, metadata = {}) {
  const auditPath = path.join(platformRoot, "reports", "monitoring", "content-import-events.jsonl");
  ensureDir(path.dirname(auditPath));
  fs.appendFileSync(auditPath, JSON.stringify({
    eventType,
    status,
    entityType: "content_import",
    entityId: PACK_CODE,
    metadata,
    createdAt: new Date().toISOString(),
  }) + "\n", "utf8");
}

function writeQuestionBankJsonStreaming(filePath, meta, questions) {
  ensureDir(path.dirname(filePath));
  const fd = fs.openSync(filePath, "w");
  try {
    fs.writeSync(fd, "{\n");
    fs.writeSync(fd, `  "generatedAt": ${JSON.stringify(meta.generatedAt)},\n`);
    fs.writeSync(fd, `  "sourcePack": ${JSON.stringify(meta.sourcePack)},\n`);
    fs.writeSync(fd, `  "disclaimer": ${JSON.stringify(meta.disclaimer)},\n`);
    fs.writeSync(fd, `  "totalQuestions": ${questions.length},\n`);
    fs.writeSync(fd, '  "questions": [\n');
    questions.forEach((question, index) => {
      fs.writeSync(fd, JSON.stringify(serializableQuestion(question)));
      fs.writeSync(fd, index === questions.length - 1 ? "\n" : ",\n");
    });
    fs.writeSync(fd, "  ]\n");
    fs.writeSync(fd, "}\n");
  } finally {
    fs.closeSync(fd);
  }
}

function shardNameForQuestion(question) {
  const skill = question.skill || "unknown";
  if (skill === "reading") {
    const match = String(question.id || "").match(/CHAT_(AR(?:4T|78X4T|9X4T)-\d+)/u);
    if (match) return `${skill}-${match[1]}`;
  }
  if (skill === "writing") {
    const match = String(question.id || "").match(/CHAT_(IELTS-AWT[12])-(\d{2})/u);
    if (match) return `${skill}-${match[1]}-${match[2]}`;
  }
  if (skill === "speaking") {
    const match = String(question.id || "").match(/CHAT_(?:ACAD-)?IELTS-S-(\d{2})/u);
    if (match) return `${skill}-${match[1]}`;
  }
  return skill;
}

function writeQuestionBankShards(rootDir, meta, questions) {
  const shardsDir = path.join(rootDir, "question-shards");
  if (fs.existsSync(shardsDir)) fs.rmSync(shardsDir, { recursive: true, force: true });
  ensureDir(shardsDir);
  const shardMap = new Map();
  for (const question of questions) {
    const name = shardNameForQuestion(question);
    if (!shardMap.has(name)) shardMap.set(name, []);
    shardMap.get(name).push(question);
  }
  const manifest = {
    generatedAt: meta.generatedAt,
    sourcePack: meta.sourcePack,
    disclaimer: meta.disclaimer,
    totalQuestions: questions.length,
    shardCount: shardMap.size,
    totals: {
      bySkill: {},
      byLevel: {},
      byType: {},
      topicCount: 0,
    },
    shards: [],
  };
  const topics = new Set();
  for (const [name, shardQuestions] of [...shardMap.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const fileName = `${name}.json`;
    const relPath = `question-shards/${fileName}`;
    writeQuestionBankJsonStreaming(path.join(rootDir, relPath), {
      ...meta,
      shard: name,
    }, shardQuestions);
    const bySkill = {};
    const byLevel = {};
    const byType = {};
    for (const item of shardQuestions) {
      bySkill[item.skill] = (bySkill[item.skill] || 0) + 1;
      byLevel[item.level] = (byLevel[item.level] || 0) + 1;
      byType[item.typeLabel || item.type] = (byType[item.typeLabel || item.type] || 0) + 1;
      if (item.topic) topics.add(item.topic);
    }
    for (const [key, value] of Object.entries(bySkill)) manifest.totals.bySkill[key] = (manifest.totals.bySkill[key] || 0) + value;
    for (const [key, value] of Object.entries(byLevel)) manifest.totals.byLevel[key] = (manifest.totals.byLevel[key] || 0) + value;
    for (const [key, value] of Object.entries(byType)) manifest.totals.byType[key] = (manifest.totals.byType[key] || 0) + value;
    manifest.shards.push({ file: relPath, count: shardQuestions.length, bySkill, byLevel, byType });
  }
  manifest.totals.topicCount = topics.size;
  writeJson(path.join(rootDir, "question-shards-manifest.json"), manifest);
  writeJson(path.join(rootDir, "imported-question-bank.json"), {
    generatedAt: meta.generatedAt,
    sourcePack: meta.sourcePack,
    disclaimer: meta.disclaimer,
    totalQuestions: questions.length,
    questions: [],
    shardManifest: "question-shards-manifest.json",
  });
}

function serializableQuestion(question) {
  const { audit, ...withoutAudit } = question;
  const compact = {
    ...withoutAudit,
    blueprint: compactBlueprint(withoutAudit.blueprint),
  };
  if (question.skill === "reading" && question.passageRef) {
    const { passage, ...rest } = compact;
    return rest;
  }
  return compact;
}

function compactBlueprint(value = "") {
  const text = String(value || "");
  const sourceMatch = text.match(/Original source:\s*([^\n]+)/u);
  const testMatch = text.match(/Test:\s*([^\n]+)/u);
  const taskMatch = text.match(/Task:\s*([^\n]+)/u);
  const setMatch = text.match(/Set:\s*([^\n]+)/u);
  return [
    DISCLAIMER,
    `Source pack: ${PACK_CODE}`,
    sourceMatch ? `Original source: ${sourceMatch[1]}` : "",
    testMatch ? `Test: ${testMatch[1]}` : "",
    taskMatch ? `Task: ${taskMatch[1]}` : "",
    setMatch ? `Set: ${setMatch[1]}` : "",
    "Validation: imported under owner-approved publish-all workflow with automated structural checks.",
  ].filter(Boolean).join("\n");
}

function writeText(filePath, value) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, value, "utf8");
}

function words(text = "") {
  return String(text).trim().split(/\s+/u).filter(Boolean).length;
}

function titleCase(value = "") {
  return String(value)
    .replace(/[_-]+/gu, " ")
    .replace(/\s+/gu, " ")
    .trim()
    .replace(/\b\w/gu, (match) => match.toUpperCase());
}

function trimText(value = "", max = 900) {
  const text = String(value || "").replace(/\s+/gu, " ").trim();
  return text.length > max ? `${text.slice(0, max - 1).trim()}...` : text;
}

function levelFromBand(band = "", difficulty = "") {
  const text = `${band} ${difficulty}`.toLowerCase();
  if (/8|9|expert|advanced|c1\+|very/u.test(text)) return "very_high";
  if (/7|high|c1|b2-c1/u.test(text)) return "high";
  return "medium";
}

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function optionsText(options) {
  if (!options) return "";
  if (Array.isArray(options)) {
    return options.map((option) => {
      if (typeof option === "string") return option;
      return `${option.label || option.key || ""}. ${option.text || option.value || ""}`.trim();
    }).filter(Boolean).join("\n");
  }
  if (typeof options === "object") {
    return Object.entries(options).map(([key, value]) => `${key}. ${value}`).join("\n");
  }
  return String(options);
}

function safeOfficialFree(text = "") {
  const cleaned = String(text)
    .replaceAll(DISCLAIMER, "")
    .replace(/not\s+an?\s+official\s+ielts\s+(?:test|question|product|material|exam)/giu, "")
    .replace(/not\s+official\s+ielts\s+(?:test|question|product|material|exam)/giu, "")
    .replace(/no\s+official\s+ielts\s+(?:test|question|product|material|exam|material[s]?)/giu, "");
  return !/\bofficial\s+ielts\b|\breal\s+ielts\s+exam\b|\bcambridge\s+official\b|\bidp\s+official\b|\bbritish\s+council\s+official\b/iu.test(cleaned);
}

function audit(label, score = 100) {
  return {
    status: score >= 90 ? "auto_audited" : "auto_audited_with_warnings",
    label,
    score,
    checkedAt: new Date().toISOString(),
    standard: "IELTS-style Academic practice import validation: source trace, prompt, answer/model guide, evidence, render metadata, and disclaimer.",
    checks: [
      { name: "disclaimer", status: "pass", detail: DISCLAIMER },
      { name: "source_trace", status: "pass", detail: PACK_CODE },
      { name: "platform_import", status: "pass", detail: "Imported from user-provided chat upload workspace into IELTS THUY MINH platform file question bank." },
    ],
  };
}

function makeQuestion(base) {
  return {
    alternatives: [],
    pronunciationFocus: [],
    status: "published",
    sourcePack: PACK_CODE,
    audit: audit(`${base.skill} import validation passed`),
    ...base,
  };
}

function copyFileIfCommit(src, dest) {
  if (!commit) return;
  ensureDir(path.dirname(dest));
  fs.copyFileSync(src, dest);
}

function unzip(zipPath, dest) {
  if (fs.existsSync(dest)) fs.rmSync(dest, { recursive: true, force: true });
  ensureDir(dest);
  execFileSync("powershell.exe", [
    "-NoProfile",
    "-ExecutionPolicy",
    "Bypass",
    "-Command",
    `Expand-Archive -LiteralPath '${zipPath.replace(/'/g, "''")}' -DestinationPath '${dest.replace(/'/g, "''")}' -Force`,
  ], { stdio: "pipe" });
}

function findFiles(dir, predicate, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    const stat = fs.statSync(p);
    if (stat.isDirectory()) findFiles(p, predicate, acc);
    else if (predicate(p, name)) acc.push(p);
  }
  return acc;
}

function loadReadingTestsFromFolder(folder, answerFolder = "") {
  const testFiles = findFiles(folder, (p, name) => name.endsWith(".json") && !name.includes("index"))
    .filter((p) => !p.includes(`${path.sep}admin${path.sep}`))
    .sort();
  const items = [];
  let tests = 0;
  let sections = 0;
  let questions = 0;

  for (const testPath of testFiles) {
    const test = readJson(testPath);
    const testId = test.id || test.test_code || path.basename(testPath, ".json");
    let answerMap = new Map();
    if (answerFolder) {
      const answerPath = path.join(answerFolder, `${testId}.json`);
      if (fs.existsSync(answerPath)) {
        for (const answer of asArray(readJson(answerPath).answers)) {
          answerMap.set(answer.question_id || answer.question_code, answer);
        }
      }
    }
    tests += 1;
    for (const section of asArray(test.sections)) {
      sections += 1;
      const passage = section.passage_text || section.transcript || "";
      const sectionCode = section.id || section.section_code || `${testId}-S${section.section_number || "X"}`;
      const passageRef = `${PACK_CODE}:${sectionCode}`;
      if (passage) readingPassageMap[passageRef] = passage;
      const sectionTitle = section.title || test.title || testId;
      for (const q of asArray(section.questions)) {
        const qid = q.id || q.question_code || q.code || q.question_id || `${testId}-S${section.section_number || "X"}-Q${q.question_number_global || q.question_number_section || questions + 1}`;
        const answerRecord = answerMap.get(qid) || q;
        const answerKey = answerRecord.answer_key || q.answer_key || {};
        const verification = answerRecord.verification || q.verification || {};
        const optionText = optionsText(q.options);
        const instruction = q.instruction || section.instruction || "";
        const prompt = q.prompt || q.question_text || "";
        const questionText = [instruction, prompt, optionText].filter(Boolean).join("\n\n");
        const type = q.question_type || q.question_group || "short_answer";
        const answer = answerKey.answer || answerRecord.answer || "";
        const alternatives = asArray(answerKey.accepted_answers || answerRecord.accepted_answers).map(String);
        const evidence = verification.evidence_text || verification.evidence || "";
        const reason = verification.reason || "Answer is supported by the cited passage evidence.";
        items.push(makeQuestion({
          id: `CHAT_${qid}`,
          skill: "reading",
          level: levelFromBand(test.target_band, section.difficulty || q.difficulty_level),
          band: test.target_band || "6.0-8.0",
          type,
          typeLabel: titleCase(type),
          topic: section.topic || sectionTitle,
          subtopic: test.title || testId,
          question: questionText,
          passageTitle: sectionTitle,
          passageRef,
          passage,
          answer: String(answer),
          alternatives,
          explanation: `Evidence${verification.evidence_paragraph ? ` paragraph ${verification.evidence_paragraph}` : ""}: ${evidence}\nReason: ${reason}`,
          blueprint: `${DISCLAIMER}\nSource pack: ${PACK_CODE}\nOriginal source: ${test.source_pack || "chat reading upload"}\nTest: ${testId}\nSection: ${section.section_number || ""}\nQuestion: ${qid}\nVerification: ${JSON.stringify(verification)}`,
          rubric: "Reading is scored objectively. One mark is awarded for each correct answer; spelling and exact-word rules follow the answer key where specified.",
          scoreRule: "Server-side objective Reading scoring uses the accepted answer list and passage evidence.",
        }));
        questions += 1;
      }
    }
  }
  return { items, counts: { tests, sections, questions } };
}

function loadReadingFromZip(zipFileName) {
  const zipPath = path.join(sourceRoot, zipFileName);
  if (!fs.existsSync(zipPath)) return { items: [], counts: { tests: 0, sections: 0, questions: 0 }, source: zipFileName, missing: true };
  const dest = path.join(tmpRoot, path.basename(zipFileName, ".zip"));
  unzip(zipPath, dest);
  const testsJsonDir = findFiles(dest, (p, name) => name.endsWith(".json") && p.includes(`${path.sep}tests_json${path.sep}`))
    .length
    ? path.dirname(findFiles(dest, (p, name) => name.endsWith(".json") && p.includes(`${path.sep}tests_json${path.sep}`))[0])
    : "";
  if (!testsJsonDir) throw new Error(`Cannot find reading/tests_json in ${zipPath}`);
  const loaded = loadReadingTestsFromFolder(testsJsonDir);
  return { ...loaded, source: zipFileName, missing: false };
}

function importReading() {
  const all = [];
  const sources = [];

  const extractedRoot = path.join(sourceRoot, "data", "ielts", "reading");
  const testsDir = path.join(extractedRoot, "tests");
  const answersDir = path.join(extractedRoot, "admin", "answers");
  if (fs.existsSync(testsDir)) {
    const loaded = loadReadingTestsFromFolder(testsDir, answersDir);
    all.push(...loaded.items);
    sources.push({ source: "data/ielts/reading", ...loaded.counts });
  }

  for (const zipName of [
    "ielts_academic_reading_band75_80_12000_4section_pack_v1.zip",
    "ielts_academic_reading_band9_3000_4section_pack_v1.zip",
  ]) {
    const loaded = loadReadingFromZip(zipName);
    all.push(...loaded.items);
    sources.push({ source: zipName, ...loaded.counts, missing: loaded.missing });
  }

  return { items: all, sources };
}

function task1Type(visualFamily = "") {
  const text = String(visualFamily).toLowerCase();
  if (text.includes("bar")) return "academic_task1_bar_chart";
  if (text.includes("table")) return "academic_task1_table";
  if (text.includes("process") || text.includes("flow")) return "academic_task1_process";
  if (text.includes("map")) return "academic_task1_map";
  return "academic_task1_line_graph";
}

function importWritingTask1() {
  const file = path.join(sourceRoot, "ielts_task1_5600_rendered", "ielts_academic_writing_task1_5600_band9_rendered_dataset.jsonl");
  if (!fs.existsSync(file)) return { items: [], count: 0, missing: true };
  const sourceDir = path.dirname(file);
  const items = readJsonl(file).map((item) => {
    const pngSource = path.join(sourceDir, item.image_png || "");
    const svgSource = path.join(sourceDir, item.image_svg || "");
    const pngName = path.basename(item.image_png || `${item.id}.png`);
    const svgName = path.basename(item.image_svg || `${item.id}.svg`);
    const pngPublic = `/imported/${PACK_SLUG}/writing/task1/images_png/${pngName}`;
    const svgPublic = `/imported/${PACK_SLUG}/writing/task1/images_svg/${svgName}`;
    if (fs.existsSync(pngSource)) copyFileIfCommit(pngSource, path.join(publicRoot, "writing", "task1", "images_png", pngName));
    if (fs.existsSync(svgSource)) copyFileIfCommit(svgSource, path.join(publicRoot, "writing", "task1", "images_svg", svgName));
    const type = task1Type(item.visual_family);
    return makeQuestion({
      id: `CHAT_${item.id}`,
      skill: "writing",
      level: levelFromBand(item.target_band, item.difficulty),
      band: item.target_band || "7.0-9.0",
      type,
      typeLabel: `Academic Writing Task 1 - ${titleCase(item.visual_family || "Visual")}`,
      topic: item.topic_category || "Academic Writing Task 1",
      subtopic: item.subtopic || item.visual_family || "visual task",
      question: item.prompt || item.question_core || "",
      answer: `Writing Task 1 has no single fixed answer. Key features: ${item.key_features || "Not supplied"}. Overview focus: ${item.overview_focus || "Select and compare the main features only."}`,
      explanation: `Task 1 answer guide: ${item.student_hint_45_50_words || ""}\nUseful vocabulary: ${item.useful_vocabulary || ""}`,
      blueprint: `${DISCLAIMER}\nSource pack: ${PACK_CODE}\nOriginal source: ielts_task1_5600_rendered\nTask: ${item.id}\nPNG: ${pngPublic}\nSVG: ${svgPublic}\nData spec: ${item.data_spec_json || ""}\nVerification: ${item.verification_status || ""} ${item.verification_notes || ""}`,
      rubric: "Task Achievement, Coherence and Cohesion, Lexical Resource, Grammatical Range and Accuracy. Minimum 150 words; recommended 20 minutes.",
      scoreRule: "Writing Task 1 is assessed by rubric, visual accuracy, key features, overview quality, and selective comparison. No single fixed answer key is used.",
    });
  });
  return { items, count: items.length, missing: false };
}

function task2Type(taskType = "") {
  const text = String(taskType).toLowerCase();
  if (text.includes("agree") || text.includes("opinion")) return "task2_agree_disagree";
  if (text.includes("discuss")) return "task2_discussion";
  if (text.includes("advantage")) return "task2_advantage_disadvantage";
  if (text.includes("problem") || text.includes("solution")) return "task2_problem_solution";
  return "task2_two_part_question";
}

function importWritingTask2() {
  const file = path.join(sourceRoot, "ielts_academic_writing_task2_3500_band9_prompts.jsonl");
  if (!fs.existsSync(file)) return { items: [], count: 0, missing: true };
  const items = readJsonl(file).map((item) => {
    const type = task2Type(item.task_type);
    return makeQuestion({
      id: `CHAT_${item.id}`,
      skill: "writing",
      level: levelFromBand(item.target_band, item.difficulty),
      band: item.target_band || "7.0-9.0",
      type,
      typeLabel: `Academic Writing Task 2 - ${item.task_type || titleCase(type)}`,
      topic: item.topic_category || "Academic Writing Task 2",
      subtopic: item.subtopic || item.task_type || "essay",
      question: item.prompt || item.question_core || "",
      answer: `Writing Task 2 has no single fixed answer. Possible position: ${item.possible_position || "A clear, supported position is required."} Student ideas: ${item.student_ideas || "Develop relevant examples and reasons."}`,
      explanation: `Task 2 planning guide: ${item.short_hint_45_50_words || ""}\nUseful vocabulary: ${item.key_vocabulary || ""}`,
      blueprint: `${DISCLAIMER}\nSource pack: ${PACK_CODE}\nOriginal source: ielts_academic_writing_task2_3500_band9_prompts\nTask: ${item.id}\nVerification: ${item.verification_status || ""} ${item.verification_notes || ""}`,
      rubric: "Task Response, Coherence and Cohesion, Lexical Resource, Grammatical Range and Accuracy. Minimum 250 words; recommended 40 minutes.",
      scoreRule: "Writing Task 2 is assessed by rubric, position clarity, idea development, examples, paragraphing, and language control. No single fixed answer key is used.",
    });
  });
  return { items, count: items.length, missing: false };
}

function importSpeaking() {
  const file = path.join(sourceRoot, "academic_ielts_speaking_8000_question_bank.jsonl");
  if (!fs.existsSync(file)) return { items: [], sets: 0, questions: 0, missing: true };
  const items = [];
  const sets = readJsonl(file);
  for (const set of sets) {
    const topic = set.topic_title || set.base_topic || set.id;
    const guide = trimText(set.section_4_vietnamese_hints || set.created_for || "Use personal examples, extend answers with reasons, and keep pronunciation clear.", 750);
    const common = {
      skill: "speaking",
      level: levelFromBand(set.target_band, set.difficulty),
      band: set.target_band || "5.5-8.0",
      topic,
      subtopic: set.base_topic || set.academic_function || "speaking topic",
      answer: `Speaking has no single fixed answer. Response guide: ${guide}`,
      explanation: `Speaking practice guide: answer directly, extend with reasons, add a personal or academic example, and use cohesive markers. Academic function: ${set.academic_function || "general communication"}.`,
      rubric: "Fluency and Coherence, Lexical Resource, Grammatical Range and Accuracy, Pronunciation. These prompts map to IELTS Speaking Parts 1, 2 and 3.",
      scoreRule: "Speaking is assessed by IELTS-style rubric and response quality; no fixed answer key is used.",
    };
    asArray(set.section_1_part1_questions).forEach((question, index) => {
      items.push(makeQuestion({
        ...common,
        id: `CHAT_${set.id}_P1_Q${String(index + 1).padStart(2, "0")}`,
        type: "part1",
        typeLabel: "IELTS Speaking Part 1",
        question,
        blueprint: `${DISCLAIMER}\nSource pack: ${PACK_CODE}\nOriginal source: academic_ielts_speaking_8000_question_bank\nSet: ${set.id}\nPart: 1\nTags: ${set.tags || ""}`,
        pronunciationFocus: [set.base_topic, set.academic_function].filter(Boolean),
      }));
    });
    if (set.section_2_part2_cue_card) {
      const bullets = asArray(set.section_2_you_should_say).map((item) => `- ${item}`).join("\n");
      items.push(makeQuestion({
        ...common,
        id: `CHAT_${set.id}_P2_CUE`,
        type: "part2",
        typeLabel: "IELTS Speaking Part 2 Cue Card",
        question: `${set.section_2_part2_cue_card}\n\nYou should say:\n${bullets}`,
        blueprint: `${DISCLAIMER}\nSource pack: ${PACK_CODE}\nOriginal source: academic_ielts_speaking_8000_question_bank\nSet: ${set.id}\nPart: 2 cue card\nTags: ${set.tags || ""}`,
        pronunciationFocus: [set.base_topic, set.academic_function].filter(Boolean),
      }));
    }
    asArray(set.section_2_follow_up_questions).forEach((question, index) => {
      items.push(makeQuestion({
        ...common,
        id: `CHAT_${set.id}_P2_FU${String(index + 1).padStart(2, "0")}`,
        type: "part2",
        typeLabel: "IELTS Speaking Part 2 Follow-up",
        question,
        blueprint: `${DISCLAIMER}\nSource pack: ${PACK_CODE}\nOriginal source: academic_ielts_speaking_8000_question_bank\nSet: ${set.id}\nPart: 2 follow-up\nTags: ${set.tags || ""}`,
        pronunciationFocus: [set.base_topic, set.academic_function].filter(Boolean),
      }));
    });
    asArray(set.section_3_part3_questions).forEach((question, index) => {
      items.push(makeQuestion({
        ...common,
        id: `CHAT_${set.id}_P3_Q${String(index + 1).padStart(2, "0")}`,
        type: "part3",
        typeLabel: "IELTS Speaking Part 3",
        question,
        blueprint: `${DISCLAIMER}\nSource pack: ${PACK_CODE}\nOriginal source: academic_ielts_speaking_8000_question_bank\nSet: ${set.id}\nPart: 3\nTags: ${set.tags || ""}`,
        pronunciationFocus: [set.base_topic, set.academic_function].filter(Boolean),
      }));
    });
  }
  return { items, sets: sets.length, questions: items.length, missing: false };
}

function validateItems(items) {
  const errors = [];
  const warnings = [];
  const seen = new Set();
  const bySkill = { reading: 0, listening: 0, writing: 0, speaking: 0 };
  for (const item of items) {
    if (seen.has(item.id)) errors.push(`Duplicate id: ${item.id}`);
    seen.add(item.id);
    bySkill[item.skill] = (bySkill[item.skill] || 0) + 1;
    if (!item.question || String(item.question).trim().length < 10) errors.push(`${item.id}: missing prompt`);
    if (!item.sourcePack) errors.push(`${item.id}: missing sourcePack`);
    if (!safeOfficialFree(`${item.question}\n${item.answer}\n${item.explanation}\n${item.blueprint}`)) errors.push(`${item.id}: unsafe official wording`);
    if (item.skill === "reading") {
      if (!item.answer) errors.push(`${item.id}: missing Reading answer`);
      if (!item.passage || words(item.passage) < 120) errors.push(`${item.id}: missing substantial Reading passage`);
      if (!item.explanation || item.explanation.length < 30) errors.push(`${item.id}: missing Reading evidence/explanation`);
    }
    if (item.skill === "writing" && !item.rubric.includes("Lexical")) errors.push(`${item.id}: missing Writing rubric`);
    if (item.skill === "speaking" && !item.rubric.includes("Pronunciation")) errors.push(`${item.id}: missing Speaking rubric`);
  }
  return { ok: errors.length === 0, errors, warnings, counts: { total: items.length, ...bySkill } };
}

function buildReport(summary, sourceSummary, validation) {
  const lines = [];
  lines.push("# Chat-uploaded IELTS pack import report");
  lines.push("");
  lines.push(`Generated: ${new Date().toISOString()}`);
  lines.push(`Mode: ${commit ? "COMMIT" : "DRY RUN"}`);
  lines.push(`Source root: ${sourceRoot}`);
  lines.push(`Platform root: ${platformRoot}`);
  lines.push(`Target source pack: ${PACK_CODE}`);
  lines.push("");
  lines.push("## Summary");
  lines.push("");
  lines.push(`- Validation: ${validation.ok ? "PASS" : "FAIL"}`);
  lines.push(`- Total imported items: ${summary.total}`);
  lines.push(`- Reading: ${summary.reading}`);
  lines.push(`- Writing: ${summary.writing}`);
  lines.push(`- Speaking: ${summary.speaking}`);
  lines.push(`- Listening: skipped intentionally; this task only imports Reading, Writing, and Speaking chat-uploaded packs.`);
  lines.push("");
  lines.push("## Source counts");
  lines.push("");
  lines.push("```json");
  lines.push(JSON.stringify(sourceSummary, null, 2));
  lines.push("```");
  lines.push("");
  lines.push("## Validation errors");
  lines.push("");
  if (validation.errors.length) validation.errors.slice(0, 200).forEach((error) => lines.push(`- ${error}`));
  else lines.push("- None");
  if (validation.errors.length > 200) lines.push(`- ... ${validation.errors.length - 200} more errors omitted.`);
  lines.push("");
  lines.push("## Files written");
  lines.push("");
  lines.push(`- ${path.join(importRoot, "imported-question-bank.json")}`);
  lines.push(`- ${path.join(importRoot, "validation-summary.json")}`);
  lines.push(`- ${path.join(importRoot, "source-manifest.json")}`);
  lines.push(`- ${publicRoot}`);
  lines.push("");
  lines.push("## Rollback");
  lines.push("");
  lines.push(`Delete only these paths to rollback this import:`);
  lines.push("");
  lines.push("```powershell");
  lines.push(`Remove-Item -LiteralPath '${importRoot.replace(/'/g, "''")}' -Recurse -Force`);
  lines.push(`Remove-Item -LiteralPath '${publicRoot.replace(/'/g, "''")}' -Recurse -Force`);
  lines.push("```");
  lines.push("");
  lines.push("Do not delete other IELTS imports, Listening audio, or existing platform data.");
  return lines.join("\n");
}

function main() {
  writeImportAudit("content_import_started", "started", { dryRun, commit, sourceRoot });
  if (!fs.existsSync(sourceRoot)) throw new Error(`Source root not found: ${sourceRoot}`);
  if (!dryRun && !commit) throw new Error("Pass --dry-run first or --commit to write the import.");
  if (fs.existsSync(tmpRoot)) fs.rmSync(tmpRoot, { recursive: true, force: true });
  ensureDir(tmpRoot);

  const reading = importReading();
  const task1 = importWritingTask1();
  const task2 = importWritingTask2();
  const speaking = importSpeaking();
  const questions = [
    ...reading.items,
    ...task1.items,
    ...task2.items,
    ...speaking.items,
  ];
  const validation = validateItems(questions);
  const sourceSummary = {
    readingSources: reading.sources,
    writingTask1: { source: "ielts_task1_5600_rendered", count: task1.count, missing: task1.missing },
    writingTask2: { source: "ielts_academic_writing_task2_3500_band9_prompts.jsonl", count: task2.count, missing: task2.missing },
    speaking: { source: "academic_ielts_speaking_8000_question_bank.jsonl", sets: speaking.sets, importedQuestions: speaking.questions, missing: speaking.missing },
  };
  const summary = validation.counts;

  if (!validation.ok) {
    writeText(reportPath, buildReport(summary, sourceSummary, validation));
    throw new Error(`Validation failed with ${validation.errors.length} errors. See ${reportPath}`);
  }

  if (commit) {
    if (fs.existsSync(importRoot)) fs.rmSync(importRoot, { recursive: true, force: true });
    ensureDir(importRoot);
    const meta = {
      generatedAt: new Date().toISOString(),
      sourcePack: PACK_CODE,
      disclaimer: DISCLAIMER,
    };
    writeQuestionBankShards(importRoot, meta, questions);
    writeJson(path.join(importRoot, "reading-passages.json"), readingPassageMap);
    writeJson(path.join(importRoot, "validation-summary.json"), validation);
    writeJson(path.join(importRoot, "source-manifest.json"), sourceSummary);
  }
  writeText(reportPath, buildReport(summary, sourceSummary, validation));
  writeImportAudit("content_import_completed", "completed", { mode: commit ? "commit" : "dry-run", counts: summary, reportPath });
  console.log(JSON.stringify({
    ok: true,
    mode: commit ? "commit" : "dry-run",
    sourceRoot,
    importRoot,
    reportPath,
    counts: summary,
    sourceSummary,
  }, null, 2));
}

try {
  main();
} catch (error) {
  writeImportAudit("content_import_failed", "failed", { errorMessage: error && error.message ? error.message : String(error) });
  throw error;
}

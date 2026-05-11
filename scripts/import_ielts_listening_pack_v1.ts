import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";

const PACK_NAME = "ielts_academic_listening_pack_v1";
const DISCLAIMER = "IELTS-style academic practice material. Not an official IELTS test.";
const root = process.cwd();
const tmpRoot = path.join(root, "tmp", "import_ielts_listening_pack_v1");
const importRoot = path.join(root, "data", "imports", PACK_NAME.replace(/_/g, "-"));
const publicAudioRoot = path.join(root, "public", "imported", PACK_NAME.replace(/_/g, "-"), "audio");
const reportPath = path.join(root, "docs", "publish_ielts_listening_pack_v1_report.md");
const rollbackPath = path.join(root, "scripts", "rollback_ielts_listening_pack_v1.ts");

type Verification = { evidence?: string; rationale?: string };
type PackQuestion = {
  number: number;
  section_number: number;
  section_question_number: number;
  question_type: string;
  instruction: string;
  prompt: string;
  answer: string;
  accepted_answers?: string[];
  verification?: Verification;
  options?: Record<string, string>;
};
type PackSection = {
  section_number: number;
  official_part_alignment?: string;
  setting?: string;
  speakers?: string[];
  question_range?: string;
  audio_style?: string;
  transcript?: string;
  transcript_text?: string;
  instruction?: string;
  questions?: PackQuestion[];
  audio_path: string;
  ssml_script_path?: string;
  audio_verification?: {
    audio_exists?: boolean;
    audio_file_size_bytes?: number;
    duration_seconds?: number;
    render_engine?: string;
    synthetic_audio_note?: string;
  };
};
type PackTest = {
  test_id: string;
  module?: string;
  originality?: string;
  format?: Record<string, unknown>;
  transcript?: { sections?: PackSection[] };
  sections: PackSection[];
  answer_key?: Array<{ number: number; answer: string; accepted_answers?: string[]; evidence?: string }>;
  verification?: Record<string, unknown>;
};
type ImportedQuestion = {
  id: string;
  skill: "listening";
  level: string;
  band: string;
  type: string;
  typeLabel: string;
  topic: string;
  subtopic: string;
  question: string;
  audioScript: string;
  audioPath: string;
  audioStatus: "available";
  answer: string;
  alternatives: string[];
  explanation: string;
  blueprint: string;
  rubric: string;
  pronunciationFocus: string[];
  scoreRule: string;
  status: string;
  sourcePack: string;
  audit: {
    status: "auto_audited";
    label: string;
    score: number;
    checkedAt: string;
    standard: string;
    checks: Array<{ name: string; status: "pass" | "warning" | "fail"; detail: string }>;
  };
};

type ValidationSummary = {
  ok: boolean;
  errors: string[];
  warnings: string[];
  counts: {
    tests: number;
    sections: number;
    questions: number;
    audioFiles: number;
    transcripts: number;
    answerKeys: number;
    verificationItems: number;
    bySection: Record<string, number>;
  };
};

function arg(name: string, fallback = "") {
  const prefix = `--${name}=`;
  const found = process.argv.find((item) => item.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
}

function hasFlag(name: string) {
  return process.argv.includes(`--${name}`);
}

function psQuote(value: string) {
  return `'${value.replace(/'/g, "''")}'`;
}

function unzip(source: string) {
  const resolved = path.resolve(source);
  if (!fs.existsSync(resolved)) throw new Error(`Source zip not found: ${resolved}`);
  if (fs.existsSync(tmpRoot)) fs.rmSync(tmpRoot, { recursive: true, force: true });
  fs.mkdirSync(tmpRoot, { recursive: true });
  if (process.platform === "win32") {
    execFileSync("powershell.exe", [
      "-NoProfile",
      "-ExecutionPolicy",
      "Bypass",
      "-Command",
      `Expand-Archive -LiteralPath ${psQuote(resolved)} -DestinationPath ${psQuote(tmpRoot)} -Force`,
    ], { stdio: "pipe" });
  } else {
    execFileSync("unzip", ["-q", resolved, "-d", tmpRoot], { stdio: "pipe" });
  }
  return resolved;
}

function findPackRoot() {
  const directManifest = path.join(tmpRoot, "MANIFEST.json");
  if (fs.existsSync(directManifest)) return tmpRoot;
  const nested = path.join(tmpRoot, "ielts_listening_academic_pack_v1");
  if (fs.existsSync(path.join(nested, "MANIFEST.json"))) return nested;
  const candidates = fs.readdirSync(tmpRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(tmpRoot, entry.name))
    .filter((dir) => fs.existsSync(path.join(dir, "MANIFEST.json")));
  if (candidates.length) return candidates[0];
  throw new Error(`Could not find MANIFEST.json under ${tmpRoot}`);
}

function readJson<T>(filePath: string): T {
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
}

function writeJson(filePath: string, value: unknown) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(value, null, 2) + "\n", "utf8");
}

function slugQuestionType(value: string) {
  const normalized = value.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  if (/lecture_note_completion/.test(normalized)) return "note_completion";
  if (/completion/.test(normalized) && /form/.test(normalized)) return "form_completion";
  if (/completion/.test(normalized) && /table/.test(normalized)) return "table_completion";
  if (/completion/.test(normalized) && /note|lecture/.test(normalized)) return "note_completion";
  if (/multiple_choice/.test(normalized)) return "multiple_choice";
  if (/matching/.test(normalized)) return "matching";
  if (/short_answer/.test(normalized)) return "short_answer";
  if (/sentence/.test(normalized)) return "sentence_completion";
  return normalized || "listening_question";
}

function titleCase(value: string) {
  return value.replace(/_/g, " ").replace(/\b\w/g, (match) => match.toUpperCase());
}

function audioDiskPath(packRoot: string, audioPath: string) {
  return path.join(packRoot, ...audioPath.split(/[\\/]+/u));
}

function publicAudioPath(fileName: string) {
  return `/imported/${PACK_NAME.replace(/_/g, "-")}/audio/${fileName}`;
}

function sha256(filePath: string) {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

function parseTests(packRoot: string) {
  const jsonlPath = path.join(packRoot, "listening", "academic_listening_75_tests_3000_questions.jsonl");
  if (!fs.existsSync(jsonlPath)) throw new Error(`Missing listening JSONL: ${jsonlPath}`);
  return fs.readFileSync(jsonlPath, "utf8")
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      try {
        return JSON.parse(line) as PackTest;
      } catch (error) {
        throw new Error(`Invalid JSONL at line ${index + 1}: ${error instanceof Error ? error.message : String(error)}`);
      }
    });
}

function validatePack(packRoot: string, tests: PackTest[]): ValidationSummary {
  const errors: string[] = [];
  const warnings: string[] = [];
  const counts = {
    tests: tests.length,
    sections: 0,
    questions: 0,
    audioFiles: 0,
    transcripts: 0,
    answerKeys: 0,
    verificationItems: 0,
    bySection: { "1": 0, "2": 0, "3": 0, "4": 0 } as Record<string, number>,
  };
  const testIds = new Set<string>();
  const audioPaths = new Set<string>();

  if (tests.length !== 75) errors.push(`Expected 75 tests, found ${tests.length}.`);

  for (const test of tests) {
    if (!test.test_id) errors.push("A test is missing test_id.");
    if (testIds.has(test.test_id)) errors.push(`Duplicate test_id: ${test.test_id}`);
    testIds.add(test.test_id);
    if (!Array.isArray(test.sections) || test.sections.length !== 4) {
      errors.push(`${test.test_id}: expected 4 sections, found ${test.sections?.length ?? 0}.`);
      continue;
    }
    const answerKeyCount = Array.isArray(test.answer_key) ? test.answer_key.length : 0;
    if (answerKeyCount !== 40) errors.push(`${test.test_id}: expected 40 answer-key entries, found ${answerKeyCount}.`);

    for (const section of test.sections) {
      counts.sections += 1;
      const sectionKey = String(section.section_number);
      if (!(sectionKey in counts.bySection)) errors.push(`${test.test_id}: invalid section number ${section.section_number}.`);
      const questions = Array.isArray(section.questions) ? section.questions : [];
      if (questions.length !== 10) errors.push(`${test.test_id} section ${section.section_number}: expected 10 questions, found ${questions.length}.`);
      const transcript = section.transcript || section.transcript_text || "";
      if (!transcript.trim()) errors.push(`${test.test_id} section ${section.section_number}: missing transcript.`);
      else counts.transcripts += 1;
      if (!section.audio_path) errors.push(`${test.test_id} section ${section.section_number}: missing audio path.`);
      else {
        const diskPath = audioDiskPath(packRoot, section.audio_path);
        if (!fs.existsSync(diskPath)) errors.push(`${test.test_id} section ${section.section_number}: audio file not found: ${section.audio_path}`);
        else if (fs.statSync(diskPath).size <= 0) errors.push(`${test.test_id} section ${section.section_number}: audio file is empty: ${section.audio_path}`);
        else audioPaths.add(section.audio_path);
      }
      for (const question of questions) {
        counts.questions += 1;
        if (sectionKey in counts.bySection) counts.bySection[sectionKey] += 1;
        if (!question.prompt?.trim()) errors.push(`${test.test_id} Q${question.number}: missing prompt.`);
        if (!question.answer?.trim()) errors.push(`${test.test_id} Q${question.number}: missing answer key.`);
        else counts.answerKeys += 1;
        if (!question.verification?.evidence?.trim()) errors.push(`${test.test_id} Q${question.number}: missing verification evidence.`);
        else counts.verificationItems += 1;
        if (!question.instruction?.trim()) warnings.push(`${test.test_id} Q${question.number}: missing instruction; section-level instruction may be required.`);
      }
    }
  }

  const mp3Dir = path.join(packRoot, "listening", "audio_mp3");
  counts.audioFiles = fs.existsSync(mp3Dir) ? fs.readdirSync(mp3Dir).filter((name) => name.toLowerCase().endsWith(".mp3")).length : 0;
  if (counts.audioFiles !== 300) errors.push(`Expected 300 MP3 audio files, found ${counts.audioFiles}.`);
  if (audioPaths.size !== 300) errors.push(`Expected 300 referenced audio paths, found ${audioPaths.size}.`);
  for (const sectionNumber of ["1", "2", "3", "4"]) {
    if (counts.bySection[sectionNumber] !== 750) errors.push(`Expected 750 questions in section ${sectionNumber}, found ${counts.bySection[sectionNumber]}.`);
  }
  if (counts.questions !== 3000) errors.push(`Expected 3000 questions, found ${counts.questions}.`);
  if (counts.sections !== 300) errors.push(`Expected 300 sections, found ${counts.sections}.`);
  if (counts.transcripts !== 300) errors.push(`Expected 300 transcripts, found ${counts.transcripts}.`);
  if (counts.answerKeys !== 3000) errors.push(`Expected 3000 answer keys, found ${counts.answerKeys}.`);
  if (counts.verificationItems !== 3000) errors.push(`Expected 3000 verification items, found ${counts.verificationItems}.`);

  return { ok: errors.length === 0, errors, warnings, counts };
}

function formatPrompt(question: PackQuestion) {
  const options = question.options
    ? Object.entries(question.options).map(([key, value]) => `${key}. ${value}`).join("\n")
    : "";
  return [question.prompt || question.instruction, options].filter(Boolean).join("\n");
}

function importedQuestionId(testId: string, questionNumber: number) {
  return `LISTENING_${testId.replace(/-/g, "_")}_${String(questionNumber).padStart(2, "0")}`;
}

function buildImportedQuestions(tests: PackTest[]): ImportedQuestion[] {
  const checkedAt = new Date().toISOString();
  const questions: ImportedQuestion[] = [];
  for (const test of tests) {
    for (const section of test.sections) {
      const transcript = section.transcript || section.transcript_text || "";
      const range = section.question_range || `${(section.section_number - 1) * 10 + 1}-${section.section_number * 10}`;
      const audioName = path.basename(section.audio_path);
      const audioPath = publicAudioPath(audioName);
      const scriptHeader = [
        `${DISCLAIMER}`,
        `${test.test_id} Section ${section.section_number}. Questions ${range}.`,
        section.official_part_alignment || "IELTS Academic Listening practice section.",
        `Setting: ${section.setting || "Listening practice"}.`,
        `Speakers: ${(section.speakers || []).join(", ") || "speaker(s)"}.`,
        "Transcript:",
      ].join("\n");
      for (const question of section.questions || []) {
        const type = slugQuestionType(question.question_type);
        const evidence = question.verification?.evidence || "Transcript evidence is included in the source pack.";
        const rationale = question.verification?.rationale || "The answer is supported by the section transcript.";
        questions.push({
          id: importedQuestionId(test.test_id, question.number),
          skill: "listening",
          level: section.section_number <= 2 ? "medium" : "high",
          band: section.section_number <= 2 ? "6.0-7.0" : "7.0-8.0",
          type,
          typeLabel: titleCase(type),
          topic: test.test_id,
          subtopic: `Section ${section.section_number}: ${section.setting || section.official_part_alignment || "Listening practice"}`,
          question: formatPrompt(question),
          audioScript: `${scriptHeader}\n${transcript}`,
          audioPath,
          audioStatus: "available",
          answer: question.answer,
          alternatives: Array.from(new Set([question.answer, ...(question.accepted_answers || [])].filter(Boolean))),
          explanation: `Transcript evidence: ${evidence}\nRationale: ${rationale}`,
          blueprint: [
            DISCLAIMER,
            `Source pack: ${PACK_NAME}`,
            `Test: ${test.test_id}`,
            `Section: ${section.section_number}`,
            `Question range: ${range}`,
            `Instruction: ${question.instruction}`,
            `Audio: ${audioPath}`,
            `Evidence: ${evidence}`,
            `Audio note: ${section.audio_verification?.synthetic_audio_note || "Synthetic TTS audio for practice."}`,
          ].join("\n"),
          rubric: "Listening objective scoring: 1 mark for a normalized answer that matches the answer key or accepted alternatives. Spelling must be accurate for completion questions.",
          pronunciationFocus: [],
          scoreRule: "1 mark if the normalized student answer matches the answer key or an accepted alternative.",
          status: "published",
          sourcePack: PACK_NAME,
          audit: {
            status: "auto_audited",
            label: "Pack validation passed",
            score: 100,
            checkedAt,
            standard: "IELTS Academic Listening pack v1 validation: source, audio, transcript, answer key, evidence, section mapping, disclaimer.",
            checks: [
              { name: "disclaimer", status: "pass", detail: DISCLAIMER },
              { name: "audio", status: "pass", detail: audioPath },
              { name: "transcript", status: "pass", detail: `Transcript kept for Section ${section.section_number}.` },
              { name: "answer_key", status: "pass", detail: question.answer },
              { name: "verification_evidence", status: "pass", detail: evidence },
            ],
          },
        });
      }
    }
  }
  return questions;
}

function buildSections(tests: PackTest[], packRoot: string) {
  return tests.flatMap((test) => test.sections.map((section) => {
    const audioName = path.basename(section.audio_path);
    const diskPath = audioDiskPath(packRoot, section.audio_path);
    return {
      id: `${test.test_id}-S${section.section_number}`,
      testId: test.test_id,
      sectionNumber: section.section_number,
      sectionType: section.official_part_alignment || "IELTS Academic Listening practice section",
      setting: section.setting || null,
      speakers: section.speakers || [],
      questionRange: section.question_range || `${(section.section_number - 1) * 10 + 1}-${section.section_number * 10}`,
      audioPath: publicAudioPath(audioName),
      sourceAudioPath: section.audio_path,
      audioChecksum: fs.existsSync(diskPath) ? sha256(diskPath) : null,
      transcript: section.transcript || section.transcript_text || "",
      instruction: section.questions?.[0]?.instruction || "Answer the questions using the recording.",
      disclaimer: DISCLAIMER,
      audioVerification: section.audio_verification || null,
    };
  }));
}

function commitImport(packRoot: string, tests: PackTest[], validation: ValidationSummary) {
  fs.mkdirSync(importRoot, { recursive: true });
  fs.mkdirSync(publicAudioRoot, { recursive: true });
  const existingPath = path.join(importRoot, "imported-question-bank.json");
  const existing = fs.existsSync(existingPath) ? readJson<{ questions?: ImportedQuestion[] }>(existingPath) : { questions: [] };
  const existingIds = new Set((existing.questions || []).map((question) => question.id));

  for (const test of tests) {
    for (const section of test.sections) {
      const sourceAudio = audioDiskPath(packRoot, section.audio_path);
      const targetAudio = path.join(publicAudioRoot, path.basename(section.audio_path));
      if (!fs.existsSync(targetAudio) || fs.statSync(targetAudio).size !== fs.statSync(sourceAudio).size) {
        fs.copyFileSync(sourceAudio, targetAudio);
      }
    }
  }

  const importedQuestions = buildImportedQuestions(tests);
  const sections = buildSections(tests, packRoot);
  const testIndex = tests.map((test) => ({
    id: test.test_id,
    code: test.test_id,
    title: `${test.test_id} - IELTS Academic Listening Practice Test`,
    module: "academic",
    skill: "listening",
    sourcePack: PACK_NAME,
    totalQuestions: 40,
    sectionCount: 4,
    status: "published",
    disclaimer: DISCLAIMER,
    originality: test.originality || "Synthetic/original IELTS-style practice material; not official IELTS material.",
    format: test.format || null,
    verification: test.verification || null,
  }));

  writeJson(existingPath, {
    generatedAt: new Date().toISOString(),
    sourcePack: PACK_NAME,
    disclaimer: DISCLAIMER,
    totalQuestions: importedQuestions.length,
    questions: importedQuestions,
  });
  writeJson(path.join(importRoot, "tests.json"), { generatedAt: new Date().toISOString(), sourcePack: PACK_NAME, tests: testIndex });
  writeJson(path.join(importRoot, "sections.json"), { generatedAt: new Date().toISOString(), sourcePack: PACK_NAME, sections });
  writeJson(path.join(importRoot, "validation-summary.json"), validation);
  return {
    testsImported: testIndex.length,
    sectionsImported: sections.length,
    questionsImported: importedQuestions.length,
    audioFilesImported: fs.readdirSync(publicAudioRoot).filter((name) => name.toLowerCase().endsWith(".mp3")).length,
    transcriptsImported: sections.filter((section) => section.transcript.trim()).length,
    answerKeysImported: importedQuestions.filter((question) => question.answer.trim()).length,
    verificationItemsImported: importedQuestions.filter((question) => question.explanation.includes("Transcript evidence:")).length,
    skippedExisting: importedQuestions.filter((question) => existingIds.has(question.id)).length,
    errors: [] as string[],
  };
}

function ensureRollbackScript() {
  const content = `import fs from "node:fs";\nimport path from "node:path";\n\nconst root = process.cwd();\nconst importRoot = path.join(root, "data", "imports", "ielts-academic-listening-pack-v1");\nconst publicAudioRoot = path.join(root, "public", "imported", "ielts-academic-listening-pack-v1");\n\nfor (const target of [importRoot, publicAudioRoot]) {\n  if (fs.existsSync(target)) {\n    fs.rmSync(target, { recursive: true, force: true });\n    console.log(JSON.stringify({ removed: target }));\n  } else {\n    console.log(JSON.stringify({ skipped: target, reason: "not_found" }));\n  }\n}\n`;
  fs.writeFileSync(rollbackPath, content, "utf8");
}

function writeReport(params: {
  inputFile: string;
  mode: string;
  packRoot: string;
  manifest: unknown;
  validationReport: unknown;
  verificationReport: string;
  preview: string;
  validation: ValidationSummary;
  importSummary?: ReturnType<typeof commitImport>;
  commandsRun: string[];
  testResults: string[];
}) {
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  const expected = { tests: 75, sections: 300, questions: 3000, audioFiles: 300, transcripts: 300, answerKeys: 3000, verificationItems: 3000 };
  const actual = params.validation.counts;
  const lines = [
    "# IELTS Academic Listening Pack v1 Publish Report",
    "",
    `Generated at: ${new Date().toISOString()}`,
    `Input file: ${params.inputFile}`,
    `Mode: ${params.mode}`,
    `Disclaimer: ${DISCLAIMER}`,
    "",
    "## Checks performed",
    "",
    "- Repository stack inspected: Next.js 14, Prisma SQLite, file-based question-bank imports, public/static audio delivery.",
    "- Zip extracted to `tmp/import_ielts_listening_pack_v1`.",
    "- MANIFEST.json, validation_report.json, verification_report.md, and PREVIEW.md were read from the pack.",
    "- JSONL was parsed and counted independently of the provided validation report.",
    "- Audio MP3 existence and non-empty file size were checked.",
    "- Transcript, answer key, verification evidence, section mapping, and disclaimer were preserved.",
    "",
    "## Counts expected vs actual",
    "",
    "| Item | Expected | Actual |",
    "| --- | ---: | ---: |",
    `| Listening tests | ${expected.tests} | ${actual.tests} |`,
    `| Listening sections | ${expected.sections} | ${actual.sections} |`,
    `| Listening questions | ${expected.questions} | ${actual.questions} |`,
    `| Section 1 questions | 750 | ${actual.bySection["1"]} |`,
    `| Section 2 questions | 750 | ${actual.bySection["2"]} |`,
    `| Section 3 questions | 750 | ${actual.bySection["3"]} |`,
    `| Section 4 questions | 750 | ${actual.bySection["4"]} |`,
    `| MP3 audio files | ${expected.audioFiles} | ${actual.audioFiles} |`,
    `| Transcripts | ${expected.transcripts} | ${actual.transcripts} |`,
    `| Answer keys | ${expected.answerKeys} | ${actual.answerKeys} |`,
    `| Verification evidence items | ${expected.verificationItems} | ${actual.verificationItems} |`,
    "",
    "## Import summary",
    "",
    params.importSummary ? `\`\`\`json\n${JSON.stringify(params.importSummary, null, 2)}\n\`\`\`` : "Dry run only. No production data or static audio files were written.",
    "",
    "## Files changed by commit mode",
    "",
    "- `data/imports/ielts-academic-listening-pack-v1/imported-question-bank.json`",
    "- `data/imports/ielts-academic-listening-pack-v1/tests.json`",
    "- `data/imports/ielts-academic-listening-pack-v1/sections.json`",
    "- `data/imports/ielts-academic-listening-pack-v1/validation-summary.json`",
    "- `public/imported/ielts-academic-listening-pack-v1/audio/*.mp3`",
    "- `scripts/import_ielts_listening_pack_v1.ts`",
    "- `scripts/rollback_ielts_listening_pack_v1.ts`",
    "- `docs/publish_ielts_listening_pack_v1_report.md`",
    "",
    "## Database/storage changes",
    "",
    "No Prisma migration was required. The platform already supports file-based imports and public static audio. Audio was copied to the repo public static folder, not stored in SQLite.",
    "",
    "## Commands run",
    "",
    ...params.commandsRun.map((cmd) => `- \`${cmd}\``),
    "",
    "## Test results",
    "",
    ...params.testResults.map((result) => `- ${result}`),
    "",
    "## Known limitations",
    "",
    "- Audio is synthetic TTS from the pack, not human-recorded official IELTS audio.",
    "- This pack is IELTS Academic-style practice material, not official IELTS content.",
    "- Learner views should keep transcripts and answer keys hidden until submission/review mode; admin views may inspect them.",
    "",
    "## Rollback instructions",
    "",
    "Run:",
    "",
    "```bash",
    "npm run import:listening-pack-v1:rollback",
    "npm run content:audit:ielts",
    "npm run audit:ielts-practice-readiness",
    "```",
    "",
    "Rollback removes only this pack's import folder and this pack's copied public audio folder. It does not touch other platform data.",
    "",
    "## Validation errors",
    "",
    params.validation.errors.length ? params.validation.errors.map((error) => `- ${error}`).join("\n") : "None.",
    "",
    "## Validation warnings",
    "",
    params.validation.warnings.length ? params.validation.warnings.slice(0, 50).map((warning) => `- ${warning}`).join("\n") : "None.",
  ];
  fs.writeFileSync(reportPath, lines.join("\n") + "\n", "utf8");
}

function main() {
  const source = arg("source", path.join(root, "ielts_academic_listening_pack_v1.zip"));
  const commit = hasFlag("commit") || hasFlag("publish");
  const dryRun = hasFlag("dry-run") || !commit;
  const commandsRun = [
    `tsx scripts/import_ielts_listening_pack_v1.ts --source=${source} ${dryRun ? "--dry-run" : "--commit"}`,
  ];
  const inputFile = unzip(source);
  const packRoot = findPackRoot();
  const manifest = readJson(path.join(packRoot, "MANIFEST.json"));
  const validationReport = readJson(path.join(packRoot, "validation_report.json"));
  const verificationReport = fs.readFileSync(path.join(packRoot, "verification_report.md"), "utf8");
  const preview = fs.readFileSync(path.join(packRoot, "PREVIEW.md"), "utf8");
  const tests = parseTests(packRoot);
  const validation = validatePack(packRoot, tests);

  if (!validation.ok) {
    writeReport({ inputFile, mode: dryRun ? "dry-run failed" : "commit blocked", packRoot, manifest, validationReport, verificationReport, preview, validation, commandsRun, testResults: ["Publish blocked because validation failed."] });
    console.log(JSON.stringify({ ok: false, mode: dryRun ? "dry-run" : "commit", validation }, null, 2));
    process.exitCode = 1;
    return;
  }

  let importSummary: ReturnType<typeof commitImport> | undefined;
  if (commit) {
    importSummary = commitImport(packRoot, tests, validation);
    ensureRollbackScript();
  }
  writeReport({ inputFile, mode: commit ? "commit" : "dry-run", packRoot, manifest, validationReport, verificationReport, preview, validation, importSummary, commandsRun, testResults: [commit ? "Pack committed after validation passed." : "Dry run passed. No import writes performed by script."] });
  console.log(JSON.stringify({
    ok: true,
    mode: commit ? "commit" : "dry-run",
    validation,
    summary: importSummary || {
      tests_imported: 0,
      sections_imported: 0,
      questions_imported: 0,
      audio_files_imported: 0,
      transcripts_imported: 0,
      answer_keys_imported: 0,
      verification_items_imported: 0,
      skipped_existing: 0,
      errors: [],
    },
    reportPath,
    rollbackPath: commit ? rollbackPath : null,
  }, null, 2));
}

main();

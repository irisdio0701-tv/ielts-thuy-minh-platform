import { createHash } from "crypto";
import fs from "fs";
import path from "path";
import { prisma } from "../../src/lib/prisma";
import { validateMockTestForStaging } from "../../src/modules/mock-test/mockTestPublishValidator";

type Skill = "listening" | "reading" | "writing" | "speaking";

type BankItem = {
  id: string;
  skill: Skill;
  type?: string;
  typeLabel?: string;
  topic?: string;
  subtopic?: string;
  question?: unknown;
  passageTitle?: string;
  passageRef?: string;
  passage?: string;
  audioScript?: string;
  audioPath?: string;
  audioStatus?: string;
  answer?: unknown;
  alternatives?: unknown[];
  explanation?: unknown;
  status?: string;
  sourcePack?: string;
  band?: string;
  level?: string;
};

type QaState = {
  status: string;
  severity: string;
  issueCategories: string[];
  humanReviewRequired: boolean;
};

type Block = {
  id: string;
  groupId: string;
  title: string;
  skill: Skill;
  part?: string;
  questionIds: string[];
  questionCount: number;
  difficultyScore: number;
  sourcePassageIds: string[];
  transcript?: string | null;
  audioPath?: string | null;
  hardBlockers: string[];
  stagingBlockers: string[];
  firstQuestion?: BankItem;
};

export type ReadingDifficultyModule = {
  readingModuleCode: string;
  structure: "strict_3_passage" | "staged_3_section_composite";
  sections: Array<{
    label: "section1" | "section2" | "section3";
    title: string;
    contentIds: string[];
    sourcePassageIds: string[];
    questionIds: string[];
    questionCount: number;
    difficultyScore: number;
    composite: boolean;
  }>;
  totalQuestions: number;
  needsReadingHumanReview: boolean;
  qaBlockers: string[];
};

export type StagedMockPlanEntry = {
  index: number;
  mockTestCode: string;
  title: string;
  mode: "staged-academic";
  status: "needs_audio";
  contentHash: string;
  listeningSections: Block[];
  readingModule: ReadingDifficultyModule;
  writingTask1: Block;
  writingTask2: Block;
  speakingPart1: Block;
  speakingPart2: Block;
  speakingPart3: Block;
  publishBlockedReasons: string[];
};

const reportDir = path.join(process.cwd(), "reports", "mock-generation");
const qaCsvPath = path.join(process.cwd(), "reports", "ielts-content-qa", "question-audit.csv");
const disclaimer = "IELTS-style academic practice material. Not an official IELTS test.";

function ensureReportDir() {
  fs.mkdirSync(reportDir, { recursive: true });
}

function writeJson(fileName: string, value: unknown) {
  ensureReportDir();
  fs.writeFileSync(path.join(reportDir, fileName), `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function csvCell(value: unknown) {
  const text = value == null ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

function writeCsv(fileName: string, rows: unknown[][]) {
  ensureReportDir();
  fs.writeFileSync(path.join(reportDir, fileName), rows.map((row) => row.map(csvCell).join(",")).join("\n") + "\n", "utf8");
}

function parseCsvLine(line: string) {
  const values: string[] = [];
  let current = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"') {
      if (quoted && line[index + 1] === '"') {
        current += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === "," && !quoted) {
      values.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  values.push(current);
  return values;
}

function textValue(value: unknown): string {
  if (typeof value === "string") return value;
  if (value == null) return "";
  if (Array.isArray(value)) return value.map(textValue).filter(Boolean).join(" ");
  if (typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return "";
    }
  }
  return String(value);
}

function hasAnswer(item: BankItem) {
  return Boolean(textValue(item.answer).trim() || (item.alternatives || []).some((answer) => textValue(answer).trim()));
}

function hasPrompt(item: BankItem) {
  return Boolean(textValue(item.question).trim());
}

function loadQaMap() {
  const map = new Map<string, QaState>();
  if (!fs.existsSync(qaCsvPath)) return map;
  const lines = fs.readFileSync(qaCsvPath, "utf8").split(/\r?\n/u).filter(Boolean);
  const header = parseCsvLine(lines.shift() || "");
  const idIndex = header.indexOf("contentId");
  const statusIndex = header.indexOf("status");
  const severityIndex = header.indexOf("severity");
  const categoriesIndex = header.indexOf("issueCategories");
  const humanIndex = header.indexOf("humanReviewRequired");
  for (const line of lines) {
    const row = parseCsvLine(line);
    const id = row[idIndex];
    if (!id) continue;
    map.set(id, {
      status: (row[statusIndex] || "needs_human_review").toLowerCase(),
      severity: (row[severityIndex] || "medium").toLowerCase(),
      issueCategories: (row[categoriesIndex] || "").split(/[;|]/u).map((item) => item.trim().toLowerCase()).filter(Boolean),
      humanReviewRequired: (row[humanIndex] || "").toLowerCase() === "true",
    });
  }
  return map;
}

async function loadQuestionBankItems(): Promise<BankItem[]> {
  const mod = await import("../../src/modules/question-bank/ieltsQuestionBank");
  const anyMod = mod as Record<string, unknown>;
  const fn = anyMod.getImportedQuestionBankItems
    || (anyMod.default as Record<string, unknown> | undefined)?.getImportedQuestionBankItems
    || (anyMod["module.exports"] as Record<string, unknown> | undefined)?.getImportedQuestionBankItems;
  if (typeof fn !== "function") throw new Error("Cannot load imported IELTS question bank items.");
  return (fn as () => BankItem[])();
}

function groupBy<T>(items: T[], keyFn: (item: T) => string) {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const key = keyFn(item);
    map.set(key, [...(map.get(key) || []), item]);
  }
  return map;
}

function sortById(items: BankItem[]) {
  return [...items].sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
}

function hasUnsafeOfficialClaim(item: BankItem) {
  const haystack = [item.question, item.explanation, item.topic, item.subtopic, item.sourcePack]
    .map(textValue)
    .join(" ")
    .replace(/IELTS-style academic practice material\.\s*Not an official IELTS test\./giu, "")
    .replace(/not an official IELTS (?:test|product|material|recording)[^.]*\.?/giu, "");
  return /\bofficial\b/iu.test(haystack);
}

function qaBlockers(items: BankItem[], qaMap: Map<string, QaState>, objective: boolean, prompt: boolean) {
  const hard = new Set<string>();
  const staging = new Set<string>();
  for (const item of items) {
    const qa = qaMap.get(item.id);
    if (qa) {
      if (qa.issueCategories.includes("copyright_risk")) hard.add("copyright_risk");
      if (qa.issueCategories.includes("answer_mismatch")) staging.add("answer_mismatch");
      if (qa.issueCategories.includes("official_claim_risk")) staging.add("official_claim_risk");
      if (qa.severity === "critical") staging.add("critical_qa_pending_review");
      if (qa.status !== "pass" || qa.humanReviewRequired) staging.add(`qa_${qa.status}`);
    } else {
      staging.add("missing_qa_report");
    }
    if (hasUnsafeOfficialClaim(item)) hard.add("unsafe_official_wording");
  }
  if (objective && !items.every(hasAnswer)) staging.add("missing_answer_key");
  if (prompt && !items.every(hasPrompt)) staging.add("missing_prompt");
  return { hardBlockers: Array.from(hard), stagingBlockers: Array.from(staging) };
}

function typeDifficulty(type?: string, typeLabel?: string) {
  const text = `${type || ""} ${typeLabel || ""}`.toLowerCase();
  if (/matching headings|matching information|matching features/u.test(text)) return 4;
  if (/yes.*no.*not given|true.*false.*not given/u.test(text)) return 3.5;
  if (/summary|multiple choice/u.test(text)) return 3;
  if (/diagram|table|form/u.test(text)) return 2.5;
  if (/sentence completion|short answer/u.test(text)) return 2;
  return 2.5;
}

function bandValue(item: BankItem) {
  const raw = `${item.band || ""} ${item.level || ""}`.toLowerCase();
  const numeric = raw.match(/([0-9](?:\.[0-9])?)/u);
  if (numeric) return Number(numeric[1]);
  if (raw.includes("very_high")) return 8;
  if (raw.includes("high")) return 7;
  if (raw.includes("medium")) return 6;
  return 6.5;
}

function readingDifficulty(items: BankItem[], sectionIndex: number) {
  const passage = items.find((item) => item.passage)?.passage || "";
  const words = passage.trim().split(/\s+/u).filter(Boolean).length;
  const passageScore = Math.min(2, words / 450);
  const typeScore = items.reduce((sum, item) => sum + typeDifficulty(item.type, item.typeLabel), 0) / Math.max(1, items.length);
  const bandScore = items.reduce((sum, item) => sum + bandValue(item), 0) / Math.max(1, items.length);
  return Number((bandScore + typeScore + passageScore + sectionIndex * 0.35).toFixed(3));
}

function listeningSectionNumber(item: BankItem) {
  const fromSubtopic = (item.subtopic || "").match(/section\s*([1-4])/iu);
  if (fromSubtopic) return Number(fromSubtopic[1]);
  const suffix = item.id.match(/_(\d{2})$/u);
  if (!suffix) return 1;
  return Math.max(1, Math.min(4, Math.ceil(Number(suffix[1]) / 10)));
}

function listeningSetKey(item: BankItem) {
  return item.topic || item.id.replace(/_[0-9]{2}$/u, "");
}

function readingGroupKey(item: BankItem) {
  return item.subtopic || item.topic || "ungrouped-reading";
}

function readingPassageKey(item: BankItem) {
  return item.passageRef || item.passageTitle || item.id;
}

function speakingSetKey(item: BankItem) {
  return item.id.replace(/_P[123].*$/u, "") || item.topic || item.subtopic || item.id;
}

function speakingPart(item: BankItem) {
  const id = item.id.toUpperCase();
  const text = `${item.type || ""} ${item.typeLabel || ""} ${textValue(item.question)}`.toLowerCase();
  if (id.includes("_P1") || /part\s*1/u.test(text)) return "part1";
  if (id.includes("_P2") || /part\s*2|cue/u.test(text)) return "part2";
  if (id.includes("_P3") || /part\s*3/u.test(text)) return "part3";
  return "unknown";
}

function isTask1(item: BankItem) {
  const text = `${item.id} ${item.type || ""} ${item.typeLabel || ""} ${textValue(item.question)}`.toLowerCase();
  return /task\s*1|awt1|academic_task1|line graph|bar chart|pie chart|table|map|process|diagram/u.test(text);
}

function isTask2(item: BankItem) {
  const text = `${item.id} ${item.type || ""} ${item.typeLabel || ""} ${textValue(item.question)}`.toLowerCase();
  return /task\s*2|awt2|academic_task2|essay/u.test(text) || !isTask1(item);
}

function makeBlock(input: {
  id: string;
  groupId: string;
  title: string;
  skill: Skill;
  items: BankItem[];
  qaMap: Map<string, QaState>;
  part?: string;
  objective?: boolean;
  prompt?: boolean;
  difficulty?: number;
}): Block {
  const sorted = sortById(input.items);
  const qa = qaBlockers(sorted, input.qaMap, Boolean(input.objective), Boolean(input.prompt));
  return {
    id: input.id,
    groupId: input.groupId,
    title: input.title,
    skill: input.skill,
    part: input.part,
    questionIds: sorted.map((item) => item.id),
    questionCount: sorted.length,
    difficultyScore: input.difficulty ?? 0,
    sourcePassageIds: Array.from(new Set(sorted.map(readingPassageKey))),
    transcript: sorted.find((item) => item.audioScript)?.audioScript || null,
    audioPath: sorted.find((item) => item.audioPath)?.audioPath || null,
    hardBlockers: qa.hardBlockers,
    stagingBlockers: qa.stagingBlockers,
    firstQuestion: sorted[0],
  };
}

function usable(block: Block) {
  return block.hardBlockers.length === 0;
}

export async function buildReadingDifficultyPlan() {
  const [items, qaMap] = await Promise.all([loadQuestionBankItems(), Promise.resolve(loadQaMap())]);
  const reading = items.filter((item) => item.skill === "reading");
  const passageBlocks = Array.from(groupBy(reading, (item) => `${readingGroupKey(item)}||${readingPassageKey(item)}`).entries()).map(([key, group]) => {
    const [groupId, passageId] = key.split("||");
    const sectionNumber = Number((passageId.match(/-S([0-9]+)/iu) || group[0]?.id.match(/-S([0-9]+)/iu) || [null, "1"])[1]);
    return makeBlock({
      id: passageId,
      groupId,
      title: group[0]?.passageTitle || group[0]?.subtopic || passageId,
      skill: "reading",
      items: group,
      qaMap,
      objective: true,
      difficulty: readingDifficulty(group, Number.isFinite(sectionNumber) ? sectionNumber : 1),
    });
  }).filter(usable);

  const modules: ReadingDifficultyModule[] = [];
  let moduleIndex = 1;
  for (const [groupId, blocks] of groupBy(passageBlocks, (block) => block.groupId)) {
    const sorted = blocks.sort((a, b) => a.difficultyScore - b.difficultyScore || a.id.localeCompare(b.id, undefined, { numeric: true }));
    if (sorted.length < 3) continue;

    let strict: Block[] | null = null;
    for (let i = 0; i < sorted.length; i += 1) {
      for (let j = i + 1; j < sorted.length; j += 1) {
        for (let k = j + 1; k < sorted.length; k += 1) {
          const candidate = [sorted[i], sorted[j], sorted[k]];
          if (candidate.reduce((sum, block) => sum + block.questionCount, 0) === 40) strict = candidate;
        }
      }
    }

    if (strict) {
      const sections = strict.sort((a, b) => a.difficultyScore - b.difficultyScore).map((block, index) => ({
        label: `section${index + 1}` as "section1" | "section2" | "section3",
        title: block.title,
        contentIds: [block.id],
        sourcePassageIds: block.sourcePassageIds,
        questionIds: block.questionIds,
        questionCount: block.questionCount,
        difficultyScore: block.difficultyScore,
        composite: false,
      }));
      modules.push({
        readingModuleCode: `READING-STAGED-${String(moduleIndex++).padStart(4, "0")}`,
        structure: "strict_3_passage",
        sections,
        totalQuestions: 40,
        needsReadingHumanReview: false,
        qaBlockers: Array.from(new Set(strict.flatMap((block) => block.stagingBlockers))),
      });
      continue;
    }

    const tenQuestionBlocks = sorted.filter((block) => block.questionCount === 10);
    if (tenQuestionBlocks.length >= 4) {
      const section1 = tenQuestionBlocks[0];
      const section2 = tenQuestionBlocks[1];
      const compositeBlocks = tenQuestionBlocks.slice(-2);
      const compositeQuestionIds = compositeBlocks.flatMap((block) => block.questionIds);
      modules.push({
        readingModuleCode: `READING-STAGED-${String(moduleIndex++).padStart(4, "0")}`,
        structure: "staged_3_section_composite",
        sections: [
          {
            label: "section1",
            title: section1.title,
            contentIds: [section1.id],
            sourcePassageIds: section1.sourcePassageIds,
            questionIds: section1.questionIds,
            questionCount: 10,
            difficultyScore: section1.difficultyScore,
            composite: false,
          },
          {
            label: "section2",
            title: section2.title,
            contentIds: [section2.id],
            sourcePassageIds: section2.sourcePassageIds,
            questionIds: section2.questionIds,
            questionCount: 10,
            difficultyScore: section2.difficultyScore,
            composite: false,
          },
          {
            label: "section3",
            title: `${compositeBlocks[0].title} + ${compositeBlocks[1].title}`,
            contentIds: compositeBlocks.map((block) => block.id),
            sourcePassageIds: compositeBlocks.flatMap((block) => block.sourcePassageIds),
            questionIds: compositeQuestionIds,
            questionCount: 20,
            difficultyScore: Number((compositeBlocks.reduce((sum, block) => sum + block.difficultyScore, 0) / compositeBlocks.length + 0.5).toFixed(3)),
            composite: true,
          },
        ],
        totalQuestions: 40,
        needsReadingHumanReview: true,
        qaBlockers: Array.from(new Set(tenQuestionBlocks.slice(0, 4).flatMap((block) => block.stagingBlockers))),
      });
    }
  }
  modules.sort((a, b) => a.readingModuleCode.localeCompare(b.readingModuleCode, undefined, { numeric: true }));
  return { generatedAt: new Date().toISOString(), modules };
}

export async function buildStagedMockPlan() {
  const [items, qaMap, readingPlan] = await Promise.all([
    loadQuestionBankItems(),
    Promise.resolve(loadQaMap()),
    buildReadingDifficultyPlan(),
  ]);
  const listeningSections = Array.from(groupBy(items.filter((item) => item.skill === "listening"), (item) => `${listeningSetKey(item)}:S${listeningSectionNumber(item)}`).entries()).map(([id, group]) => makeBlock({
    id,
    groupId: listeningSetKey(group[0]),
    title: `${group[0]?.topic || "Listening"} Section ${listeningSectionNumber(group[0])}`,
    skill: "listening",
    part: `section${listeningSectionNumber(group[0])}`,
    items: group,
    qaMap,
    objective: true,
  })).filter((block) => usable(block) && block.questionCount === 10 && block.transcript && block.questionIds.length === 10);
  const listeningSets = Array.from(groupBy(listeningSections, (block) => block.groupId).values())
    .map((group) => ["section1", "section2", "section3", "section4"].map((part) => group.find((block) => block.part === part)).filter(Boolean) as Block[])
    .filter((group) => group.length === 4);

  const writingTask1 = items.filter((item) => item.skill === "writing" && isTask1(item)).map((item) => makeBlock({ id: item.id, groupId: item.id, title: item.topic || "Academic Writing Task 1", skill: "writing", part: "task1", items: [item], qaMap, prompt: true })).filter((block) => usable(block) && block.stagingBlockers.length === 0);
  const writingTask2 = items.filter((item) => item.skill === "writing" && isTask2(item)).map((item) => makeBlock({ id: item.id, groupId: item.id, title: item.topic || "Academic Writing Task 2", skill: "writing", part: "task2", items: [item], qaMap, prompt: true })).filter((block) => usable(block) && block.stagingBlockers.length === 0);

  const speakingBlocks = Array.from(groupBy(items.filter((item) => item.skill === "speaking"), speakingSetKey).entries()).flatMap(([groupId, group]) => {
    const byPart = groupBy(group, speakingPart);
    return ["part1", "part2", "part3"].map((part) => makeBlock({
      id: `${groupId}:${part}`,
      groupId,
      title: `${group[0]?.topic || "Speaking"} ${part.toUpperCase()}`,
      skill: "speaking",
      part,
      items: byPart.get(part) || [],
      qaMap,
      prompt: true,
    }));
  }).filter((block) => usable(block) && block.questionCount > 0 && block.stagingBlockers.length === 0);
  const speakingPart1 = speakingBlocks.filter((block) => block.part === "part1");
  const speakingPart2 = speakingBlocks.filter((block) => block.part === "part2");
  const speakingPart3 = speakingBlocks.filter((block) => block.part === "part3");

  const count = Math.min(listeningSets.length, readingPlan.modules.length, writingTask1.length, writingTask2.length, speakingPart1.length, speakingPart2.length, speakingPart3.length);
  const plan: StagedMockPlanEntry[] = [];
  for (let index = 0; index < count; index += 1) {
    const contentIds = [
      ...listeningSets[index].flatMap((block) => block.questionIds),
      ...readingPlan.modules[index].sections.flatMap((section) => section.questionIds),
      ...writingTask1[index].questionIds,
      ...writingTask2[index].questionIds,
      ...speakingPart1[index].questionIds,
      ...speakingPart2[index].questionIds,
      ...speakingPart3[index].questionIds,
    ];
    const contentHash = createHash("sha256").update(contentIds.join("|")).digest("hex").slice(0, 16);
    const readingReview = readingPlan.modules[index].needsReadingHumanReview ? ["reading_composite_section_needs_review"] : [];
    plan.push({
      index: index + 1,
      mockTestCode: `IELTS-TM-STAGED-${String(index + 1).padStart(3, "0")}`,
      title: `IELTS THÙY MINH Academic Mock Staging ${String(index + 1).padStart(3, "0")}`,
      mode: "staged-academic",
      status: "needs_audio",
      contentHash,
      listeningSections: listeningSets[index],
      readingModule: readingPlan.modules[index],
      writingTask1: writingTask1[index],
      writingTask2: writingTask2[index],
      speakingPart1: speakingPart1[index],
      speakingPart2: speakingPart2[index],
      speakingPart3: speakingPart3[index],
      publishBlockedReasons: ["audio_not_approved", "pending_tts", ...readingReview],
    });
  }
  return {
    generatedAt: new Date().toISOString(),
    capacity: {
      stagedMockCount: count,
      stagedListeningFullSets: listeningSets.length,
      stagedReading3SectionModules: readingPlan.modules.length,
      validWritingFullSets: Math.min(writingTask1.length, writingTask2.length),
      validSpeakingFullSets: Math.min(speakingPart1.length, speakingPart2.length, speakingPart3.length),
    },
    readingPlan,
    plan,
  };
}

export function writeReadingDifficultyReports(readingPlan: Awaited<ReturnType<typeof buildReadingDifficultyPlan>>) {
  ensureReportDir();
  writeJson("reading-difficulty-plan.json", readingPlan);
  writeCsv("reading-difficulty-plan.csv", [
    ["readingModuleCode", "structure", "section1Ids", "section1Count", "section1Difficulty", "section2Ids", "section2Count", "section2Difficulty", "section3Ids", "section3Count", "section3Difficulty", "totalQuestions", "humanReviewRequired", "qaBlockers"],
    ...readingPlan.modules.map((module) => [
      module.readingModuleCode,
      module.structure,
      module.sections[0]?.contentIds.join("|"),
      module.sections[0]?.questionCount,
      module.sections[0]?.difficultyScore,
      module.sections[1]?.contentIds.join("|"),
      module.sections[1]?.questionCount,
      module.sections[1]?.difficultyScore,
      module.sections[2]?.contentIds.join("|"),
      module.sections[2]?.questionCount,
      module.sections[2]?.difficultyScore,
      module.totalQuestions,
      module.needsReadingHumanReview,
      module.qaBlockers.join("|"),
    ]),
  ]);
  writeCsv("reading-composite-section-plan.csv", [
    ["readingModuleCode", "sectionLabel", "contentIds", "questionCount", "difficultyScore", "needsHumanReview"],
    ...readingPlan.modules.flatMap((module) => module.sections.filter((section) => section.composite).map((section) => [module.readingModuleCode, section.label, section.contentIds.join("|"), section.questionCount, section.difficultyScore, module.needsReadingHumanReview])),
  ]);
  writeCsv("reading-difficulty-blockers.csv", [
    ["readingModuleCode", "structure", "qaBlockers"],
    ...readingPlan.modules.filter((module) => module.qaBlockers.length).map((module) => [module.readingModuleCode, module.structure, module.qaBlockers.join("|")]),
  ]);
  fs.writeFileSync(path.join(reportDir, "reading-difficulty-plan.md"), [
    "# Reading difficulty plan",
    "",
    `Generated modules: ${readingPlan.modules.length}`,
    `Strict 3-passage modules: ${readingPlan.modules.filter((module) => module.structure === "strict_3_passage").length}`,
    `Staged composite modules: ${readingPlan.modules.filter((module) => module.structure === "staged_3_section_composite").length}`,
    "",
    "Difficulty uses available band/level metadata, passage length, question-type weights, and original section order.",
    "",
  ].join("\n"), "utf8");
}

export function writeStagedPlanReports(result: Awaited<ReturnType<typeof buildStagedMockPlan>>) {
  ensureReportDir();
  writeReadingDifficultyReports(result.readingPlan);
  writeJson("staged-plan.json", { generatedAt: result.generatedAt, capacity: result.capacity, plan: result.plan });
  writeCsv("staged-plan.csv", [
    ["mockTestCode", "title", "status", "listeningSections", "readingModuleCode", "readingStructure", "writingTask1", "writingTask2", "speakingPart1", "speakingPart2", "speakingPart3", "publishBlockedReasons", "contentHash"],
    ...result.plan.map((entry) => [entry.mockTestCode, entry.title, entry.status, entry.listeningSections.map((block) => block.id).join("|"), entry.readingModule.readingModuleCode, entry.readingModule.structure, entry.writingTask1.id, entry.writingTask2.id, entry.speakingPart1.id, entry.speakingPart2.id, entry.speakingPart3.id, entry.publishBlockedReasons.join("|"), entry.contentHash]),
  ]);
  writeCsv("listening-pending-tts.csv", [
    ["mockTestCode", "listeningSectionId", "scriptHash", "status", "audioPathReference"],
    ...result.plan.flatMap((entry) => entry.listeningSections.map((section) => [entry.mockTestCode, section.id, createHash("sha256").update(section.transcript || section.id).digest("hex"), "pending_tts", section.audioPath || ""])),
  ]);
  writeCsv("listening-audio-blockers.csv", [
    ["mockTestCode", "listeningSectionId", "blockers"],
    ...result.plan.flatMap((entry) => entry.listeningSections.map((section) => [entry.mockTestCode, section.id, "audio_not_approved|pending_tts"])),
  ]);
  fs.writeFileSync(path.join(reportDir, "listening-staging-plan.md"), [
    "# Listening staging plan",
    "",
    `Staged mocks requiring TTS/admin approval: ${result.plan.length}`,
    "No staged Listening section is marked approved or learner-ready.",
    "",
  ].join("\n"), "utf8");
}

function sectionSettings(base: Record<string, unknown>) {
  return JSON.stringify(base);
}

async function createStagedMock(entry: StagedMockPlanEntry, source: string) {
  const existing = await prisma.prodMockTest.findFirst({
    where: {
      AND: [
        { metadataJson: { contains: `"mode":"staged-academic"` } },
        { metadataJson: { contains: `"contentHash":"${entry.contentHash}"` } },
      ],
    },
  });
  if (existing) {
    return { action: "existing", mockId: existing.id, title: existing.title, status: existing.status, validation: await validateMockTestForStaging(existing.id) };
  }

  const mock = await prisma.prodMockTest.create({
    data: {
      title: entry.title,
      testType: "academic",
      status: "needs_audio",
      createdBy: "staged-academic-generator",
      metadataJson: JSON.stringify({
        mode: "staged-academic",
        source,
        generatedBy: "scripts/generate-staged-mock-tests.ts",
        mockTestCode: entry.mockTestCode,
        contentHash: entry.contentHash,
        fullAcademicMock: false,
        learnerVisible: false,
        needsAudioRender: true,
        ttsRenderRequired: true,
        listeningAudioStatus: "pending_tts",
        readingStructure: entry.readingModule.structure,
        needsReadingHumanReview: entry.readingModule.needsReadingHumanReview,
        publishBlockedReasons: entry.publishBlockedReasons,
        disclaimer,
      }),
    },
  });

  const createSection = async (skill: Skill, title: string, sortOrder: number, timeLimitMinutes: number, questionIds: string[], settings: Record<string, unknown>) => {
    const section = await prisma.prodMockTestSection.create({
      data: { mockTestId: mock.id, skill, title, sortOrder, timeLimitMinutes, settingsJson: sectionSettings(settings) },
    });
    await prisma.prodMockTestQuestion.createMany({
      data: questionIds.map((questionId, index) => ({ mockTestId: mock.id, sectionId: section.id, questionId, sortOrder: index + 1 })),
    });
  };

  let sortOrder = 1;
  for (const section of entry.listeningSections) {
    await createSection("listening", `Listening ${section.part?.replace("section", "Section ") || ""}`, sortOrder++, 30, section.questionIds, {
      mode: "staged-academic",
      contentStatus: "pending_tts",
      audioStatus: "pending_tts",
      listeningAudioStatus: "pending_tts",
      audioUrl: null,
      audioPathReference: section.audioPath || null,
      transcript: section.transcript || null,
      ttsRenderRequired: true,
      needsAudioRender: true,
      learnerVisible: false,
      answerKeysReady: true,
      publishBlockedReasons: ["audio_not_approved", "pending_tts"],
      sourceUnitId: section.id,
    });
  }
  for (const readingSection of entry.readingModule.sections) {
    await createSection("reading", `Reading ${readingSection.label.replace("section", "Section ")}`, sortOrder++, 60, readingSection.questionIds, {
      mode: "staged-academic",
      readingStructure: entry.readingModule.structure,
      sectionLabel: readingSection.label,
      composite: readingSection.composite,
      sourcePassageIds: readingSection.sourcePassageIds,
      contentIds: readingSection.contentIds,
      difficultyScore: readingSection.difficultyScore,
      needsReadingHumanReview: readingSection.composite || entry.readingModule.needsReadingHumanReview,
      answerKeysReady: true,
      learnerVisible: false,
      publishBlockedReasons: readingSection.composite ? ["reading_composite_section_needs_review"] : [],
    });
  }
  await createSection("writing", "Academic Writing Task 1 and Task 2", sortOrder++, 60, [...entry.writingTask1.questionIds, ...entry.writingTask2.questionIds], {
    mode: "staged-academic",
    promptsReady: true,
    taskTypes: ["task1", "task2"],
    learnerVisible: false,
  });
  for (const speaking of [entry.speakingPart1, entry.speakingPart2, entry.speakingPart3]) {
    await createSection("speaking", `Speaking ${speaking.part?.toUpperCase()}`, sortOrder++, 14, speaking.questionIds, {
      mode: "staged-academic",
      promptsReady: true,
      parts: speaking.part ? [speaking.part] : [],
      learnerVisible: false,
    });
  }
  return { action: "created", mockId: mock.id, title: mock.title, status: mock.status, validation: await validateMockTestForStaging(mock.id) };
}

export async function runStagedMockGeneration(options: { apply?: boolean; limit?: number; max?: boolean; source?: string }) {
  const result = await buildStagedMockPlan();
  writeStagedPlanReports(result);
  const selected = result.plan.slice(0, options.max ? undefined : Math.max(0, options.limit || 0) || undefined);
  const generationResults = [];
  for (const entry of selected) {
    if (!options.apply) {
      generationResults.push({ action: "dry_run", mockTestCode: entry.mockTestCode, title: entry.title, status: entry.status, learnerVisible: false, validation: null, blockers: entry.publishBlockedReasons });
      continue;
    }
    const created = await createStagedMock(entry, options.source || "staged_academic_generator");
    generationResults.push({ mockTestCode: entry.mockTestCode, ...created, learnerVisible: false, blockers: created.validation.blockers });
  }
  writeJson("staged-generated.json", { generatedAt: new Date().toISOString(), dryRun: !options.apply, selected: selected.length, results: generationResults });
  writeCsv("staged-generated.csv", [
    ["mockTestCode", "mockId", "title", "action", "status", "learnerVisible", "stagedReady", "publishAllowed", "blockers"],
    ...generationResults.map((row) => [row.mockTestCode, "mockId" in row ? row.mockId : "", row.title, row.action, row.status, row.learnerVisible, row.validation?.stagedReady ?? "", row.validation?.publishAllowed ?? "", row.blockers.join("|")]),
  ]);
  writeCsv("staged-validator-results.csv", [
    ["mockTestCode", "mockId", "structurallyComplete", "stagedReady", "strictAcademicReady", "learnerVisibleAllowed", "publishAllowed", "blockers", "warnings"],
    ...generationResults.map((row) => [row.mockTestCode, "mockId" in row ? row.mockId : "", row.validation?.structurallyComplete ?? "", row.validation?.stagedReady ?? "", row.validation?.strictAcademicReady ?? "", row.validation?.learnerVisibleAllowed ?? "", row.validation?.publishAllowed ?? "", row.validation?.blockers.join("|") || "", row.validation?.warnings.join("|") || ""]),
  ]);
  writeCsv("staged-audio-render-queue.csv", [
    ["mockTestCode", "mockId", "status", "ttsProvider", "ttsVoice", "audioUrl", "errorMessage"],
    ...generationResults.flatMap((row) => result.plan.find((entry) => entry.mockTestCode === row.mockTestCode)?.listeningSections.map((section) => [row.mockTestCode, "mockId" in row ? row.mockId : "", "pending_tts", "", "", "", `Render required for ${section.id}`]) || []),
  ]);
  writeCsv("staged-reading-review-queue.csv", [
    ["mockTestCode", "mockId", "readingModuleCode", "readingStructure", "needsReadingHumanReview", "section3ContentIds"],
    ...generationResults.map((row) => {
      const entry = result.plan.find((candidate) => candidate.mockTestCode === row.mockTestCode);
      return [row.mockTestCode, "mockId" in row ? row.mockId : "", entry?.readingModule.readingModuleCode || "", entry?.readingModule.structure || "", entry?.readingModule.needsReadingHumanReview || false, entry?.readingModule.sections[2]?.contentIds.join("|") || ""];
    }),
  ]);
  fs.writeFileSync(path.join(reportDir, "staged-generated.md"), [
    "# Staged Academic Mock Generation",
    "",
    `Dry run: ${!options.apply}`,
    `Selected staged mocks: ${selected.length}`,
    `Created/existing rows: ${generationResults.filter((row) => row.action !== "dry_run").length}`,
    `Learner-visible rows: ${generationResults.filter((row) => row.learnerVisible).length}`,
    "",
    "Staged mocks are not published and are not learner-ready until Listening audio is rendered/admin-approved and Reading composite sections pass human review.",
    "",
  ].join("\n"), "utf8");
  return { ...result, selected, results: generationResults };
}


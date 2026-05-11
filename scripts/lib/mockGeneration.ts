import { createHash } from "crypto";
import fs from "fs";
import path from "path";
import { prisma } from "../../src/lib/prisma";
import { validateMockTestForPublish } from "../../src/modules/mock-test/mockTestPublishValidator";

type Skill = "listening" | "reading" | "writing" | "speaking";

type BankItem = {
  id: string;
  skill: Skill;
  type?: string;
  typeLabel?: string;
  topic?: string;
  subtopic?: string;
  question?: string;
  passageTitle?: string;
  passageRef?: string;
  passage?: string;
  audioScript?: string;
  audioPath?: string;
  audioStatus?: string;
  answer?: string;
  alternatives?: string[];
  explanation?: string;
  status?: string;
  sourcePack?: string;
  band?: string;
  level?: string;
};

export type QaState = {
  status: string;
  severity: string;
  issueCategories: string[];
  humanReviewRequired: boolean;
};

type UnitStatus = "valid" | "draft" | "blocked";

export type ContentUnit = {
  id: string;
  title: string;
  skill: Skill;
  groupId?: string;
  part?: string;
  topic?: string;
  sourcePack?: string;
  questionIds: string[];
  questionCount: number;
  status: UnitStatus;
  blockers: string[];
  draftBlockers: string[];
  audioUrl?: string | null;
  transcript?: string | null;
  qaSummary?: Record<string, number>;
  sortKey: string;
};

export type MockPlanEntry = {
  index: number;
  mockTestCode: string;
  title: string;
  status: "ready" | "draft" | "needs_audio" | "needs_qa" | "blocked";
  contentHash: string;
  listeningSectionIds: string[];
  readingPassageIds: string[];
  writingTask1Id: string;
  writingTask2Id: string;
  speakingPart1Id: string;
  speakingPart2Id: string;
  speakingPart3Id: string;
  questionCounts: { listening: number; reading: number; writing: number; speaking: number; total: number };
  readinessBlockers: string[];
  qaBlockers: string[];
  audioBlockers: string[];
  validatorResult?: { canPublish: boolean; missing: string[]; warnings: string[] };
};

export type MockInventory = {
  generatedAt: string;
  totals: Record<Skill, number>;
  listening: {
    totalSections: number;
    sectionsWithExactly10Questions: number;
    sectionsWithCompleteAnswerKeys: number;
    sectionsWithScriptOrTranscript: number;
    sectionsWithAudioUrl: number;
    sectionsWithAudioStatusApproved: number;
    blockedByMissingAudio: number;
    blockedByUnapprovedAudio: number;
    blockedByMissingAnswerKey: number;
    blockedByQaIssue: number;
    validFullSets: number;
    draftFullSets: number;
  };
  reading: {
    totalPassages: number;
    passagesWithQuestions: number;
    passagesWithCompleteAnswerKeys: number;
    passagesWithQaPassOrManualApproval: number;
    blockedByAnswerMismatch: number;
    blockedByMissingAnswerKey: number;
    blockedByCriticalQa: number;
    possibleFullSets: number;
    strictValidFullSets: number;
    draftFullSets: number;
  };
  writing: {
    totalTask1Prompts: number;
    validTask1Prompts: number;
    totalTask2Prompts: number;
    validTask2Prompts: number;
    blockedPrompts: number;
    validFullSets: number;
    draftFullSets: number;
  };
  speaking: {
    totalPart1Sets: number;
    totalPart2CueCards: number;
    totalPart3Sets: number;
    validPart1Sets: number;
    validPart2CueCards: number;
    validPart3Sets: number;
    validFullSets: number;
    draftFullSets: number;
    duplicateGroups: number;
    blockedPrompts: number;
  };
  mockTestCapacity: {
    publishableMockCount: number;
    draftMockCount: number;
    bottleneckSkill: string;
    formula: string;
  };
  units: {
    listeningValid: ContentUnit[];
    listeningDraft: ContentUnit[];
    listeningBlocked: ContentUnit[];
    readingValid: ContentUnit[];
    readingDraft: ContentUnit[];
    readingBlocked: ContentUnit[];
    writingTask1Valid: ContentUnit[];
    writingTask1Draft: ContentUnit[];
    writingTask1Blocked: ContentUnit[];
    writingTask2Valid: ContentUnit[];
    writingTask2Draft: ContentUnit[];
    writingTask2Blocked: ContentUnit[];
    speakingPart1Valid: ContentUnit[];
    speakingPart1Draft: ContentUnit[];
    speakingPart1Blocked: ContentUnit[];
    speakingPart2Valid: ContentUnit[];
    speakingPart2Draft: ContentUnit[];
    speakingPart2Blocked: ContentUnit[];
    speakingPart3Valid: ContentUnit[];
    speakingPart3Draft: ContentUnit[];
    speakingPart3Blocked: ContentUnit[];
    readingSetsValid: ContentUnit[][];
    readingSetsDraft: ContentUnit[][];
    listeningSetsValid: ContentUnit[][];
    listeningSetsDraft: ContentUnit[][];
  };
};

const reportDir = path.join(process.cwd(), "reports", "mock-generation");
const qaCsvPath = path.join(process.cwd(), "reports", "ielts-content-qa", "question-audit.csv");
const safeDisclaimer = "IELTS-style academic practice material. Not an official IELTS test.";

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

function writeContentQaSnapshot(fileName: string, note: string) {
  ensureReportDir();
  const source = path.join(process.cwd(), "reports", "ielts-content-qa", "summary.md");
  const summary = fs.existsSync(source)
    ? fs.readFileSync(source, "utf8")
    : "No IELTS content QA summary exists yet. Run npm run audit:ielts-content.";
  fs.writeFileSync(path.join(reportDir, fileName), [
    `# Content QA snapshot: ${note}`,
    "",
    "This snapshot is copied from the current IELTS content QA report so mock assembly can prove it did not silently bypass human-review or critical-content gates.",
    "",
    summary,
  ].join("\n"), "utf8");
}

function parseCsvLine(line: string) {
  const out: string[] = [];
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
      out.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  out.push(current);
  return out;
}

export function loadQaMap() {
  const map = new Map<string, QaState>();
  if (!fs.existsSync(qaCsvPath)) return map;
  const lines = fs.readFileSync(qaCsvPath, "utf8").split(/\r?\n/u).filter(Boolean);
  const header = parseCsvLine(lines.shift() || "");
  const indexOf = (name: string) => header.indexOf(name);
  const idIndex = indexOf("contentId");
  const statusIndex = indexOf("status");
  const severityIndex = indexOf("severity");
  const categoriesIndex = indexOf("issueCategories");
  const humanIndex = indexOf("humanReviewRequired");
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
  if (typeof fn !== "function") throw new Error("Cannot load imported question bank items.");
  return (fn as () => BankItem[])();
}

function hasAnswer(item: BankItem) {
  return Boolean(textValue(item.answer).trim() || (item.alternatives || []).some((answer) => textValue(answer).trim()));
}

function hasPrompt(item: BankItem) {
  return Boolean(textValue(item.question).trim());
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

function hasUnsafeOfficialClaim(item: BankItem) {
  const haystack = [item.question, item.explanation, item.topic, item.subtopic, item.sourcePack]
    .map(textValue)
    .filter(Boolean)
    .join(" ")
    .replace(/IELTS-style academic practice material\.\s*Not an official IELTS test\./giu, "")
    .replace(/not an official IELTS (?:test|product|material|recording)[^.]*\.?/giu, "");
  return /\bofficial\b/iu.test(haystack);
}

function qaForItem(item: BankItem, qaMap: Map<string, QaState>) {
  const qa = qaMap.get(item.id);
  const blockers: string[] = [];
  const draftBlockers: string[] = [];
  if (!qa) {
    draftBlockers.push("missing_qa_report");
  } else {
    if (qa.status === "pass" && qa.severity !== "critical" && !qa.humanReviewRequired) {
      // Publishable for QA.
    } else {
      draftBlockers.push(`qa_${qa.status}`);
    }
    if (qa.severity === "critical") draftBlockers.push("critical_qa");
    if (qa.issueCategories.includes("answer_mismatch")) draftBlockers.push("answer_mismatch");
    if (qa.issueCategories.includes("official_claim_risk")) draftBlockers.push("official_claim_risk");
    if (qa.issueCategories.includes("copyright_risk")) blockers.push("copyright_risk");
    if (qa.issueCategories.includes("missing_answer_key")) draftBlockers.push("missing_answer_key");
  }
  if (hasUnsafeOfficialClaim(item)) blockers.push("unsafe_official_wording");
  return { blockers: Array.from(new Set(blockers)), draftBlockers: Array.from(new Set(draftBlockers)), qa };
}

function unitFromItems(input: {
  id: string;
  title: string;
  skill: Skill;
  items: BankItem[];
  qaMap: Map<string, QaState>;
  groupId?: string;
  part?: string;
  requiredAnswers?: boolean;
  requiredPrompts?: boolean;
  requireAudio?: boolean;
  requireTranscript?: boolean;
  requireExactly?: number;
  sortKey?: string;
}): ContentUnit {
  const blockers: string[] = [];
  const draftBlockers: string[] = [];
  const qaSummary: Record<string, number> = {};
  for (const item of input.items) {
    const qa = qaForItem(item, input.qaMap);
    for (const blocker of qa.blockers) blockers.push(blocker);
    for (const blocker of qa.draftBlockers) draftBlockers.push(blocker);
    const key = qa.qa?.status || "missing_qa_report";
    qaSummary[key] = (qaSummary[key] || 0) + 1;
  }
  if (input.requireExactly && input.items.length !== input.requireExactly) draftBlockers.push(`expected_${input.requireExactly}_questions`);
  if (input.requiredAnswers && !input.items.every(hasAnswer)) draftBlockers.push("missing_answer_key");
  if (input.requiredPrompts && !input.items.every(hasPrompt)) draftBlockers.push("missing_prompt");
  const audioUrl = input.items.find((item) => item.audioPath)?.audioPath || null;
  const transcript = input.items.find((item) => item.audioScript)?.audioScript || null;
  if (input.requireAudio) {
    if (!audioUrl) draftBlockers.push("missing_audio");
    if (!input.items.every((item) => item.audioStatus === "available")) draftBlockers.push("unapproved_or_missing_audio");
  }
  if (input.requireTranscript && !transcript) draftBlockers.push("missing_transcript");
  const uniqueBlockers = Array.from(new Set(blockers));
  const uniqueDraftBlockers = Array.from(new Set(draftBlockers));
  const status: UnitStatus = uniqueBlockers.length ? "blocked" : uniqueDraftBlockers.length ? "draft" : "valid";
  return {
    id: input.id,
    title: input.title,
    skill: input.skill,
    groupId: input.groupId,
    part: input.part,
    topic: input.items[0]?.topic,
    sourcePack: input.items[0]?.sourcePack,
    questionIds: input.items.map((item) => item.id),
    questionCount: input.items.length,
    status,
    blockers: uniqueBlockers,
    draftBlockers: uniqueDraftBlockers,
    audioUrl,
    transcript,
    qaSummary,
    sortKey: input.sortKey || input.id,
  };
}

function groupBy<T>(items: T[], keyFn: (item: T) => string) {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const key = keyFn(item);
    map.set(key, [...(map.get(key) || []), item]);
  }
  return map;
}

function sortItems(items: BankItem[]) {
  return [...items].sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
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

function readingSetKey(item: BankItem) {
  return item.subtopic || item.topic || (item.passageRef || item.passageTitle || item.id).replace(/-S[0-9]+.*$/u, "");
}

function speakingSetKey(item: BankItem) {
  return item.id.replace(/_P[123].*$/u, "") || item.topic || item.subtopic || item.id;
}

function speakingPart(item: BankItem) {
  const id = item.id.toUpperCase();
  const type = `${item.type || ""} ${item.typeLabel || ""} ${item.question || ""}`.toLowerCase();
  if (id.includes("_P1") || /part\s*1/u.test(type)) return "part1";
  if (id.includes("_P2") || /part\s*2|cue/u.test(type)) return "part2";
  if (id.includes("_P3") || /part\s*3/u.test(type)) return "part3";
  return "unknown";
}

function isWritingTask1(item: BankItem) {
  const text = `${item.id} ${item.type || ""} ${item.typeLabel || ""} ${item.question || ""}`.toLowerCase();
  return /task\s*1|awt1|academic_task1|line graph|bar chart|pie chart|table|map|process|diagram/u.test(text);
}

function isWritingTask2(item: BankItem) {
  const text = `${item.id} ${item.type || ""} ${item.typeLabel || ""} ${item.question || ""}`.toLowerCase();
  return /task\s*2|awt2|academic_task2|essay/u.test(text) || !isWritingTask1(item);
}

function splitUnits(units: ContentUnit[]) {
  return {
    valid: units.filter((unit) => unit.status === "valid").sort((a, b) => a.sortKey.localeCompare(b.sortKey, undefined, { numeric: true })),
    draft: units.filter((unit) => unit.status !== "blocked").sort((a, b) => a.sortKey.localeCompare(b.sortKey, undefined, { numeric: true })),
    blocked: units.filter((unit) => unit.status === "blocked").sort((a, b) => a.sortKey.localeCompare(b.sortKey, undefined, { numeric: true })),
  };
}

function makeReadingSets(passages: ContentUnit[]) {
  const bySet = groupBy(passages, (passage) => passage.groupId || passage.id.replace(/:S?[0-9]+$/iu, ""));
  const sets: ContentUnit[][] = [];
  for (const [, group] of bySet) {
    const sorted = group.sort((a, b) => a.sortKey.localeCompare(b.sortKey, undefined, { numeric: true }));
    if (sorted.length < 3) continue;
    for (let start = 0; start + 2 < sorted.length; start += 3) {
      const candidate = sorted.slice(start, start + 3);
      if (candidate.reduce((sum, unit) => sum + unit.questionCount, 0) === 40) sets.push(candidate);
    }
  }
  return sets.sort((a, b) => a[0].sortKey.localeCompare(b[0].sortKey, undefined, { numeric: true }));
}

function makeListeningSets(sections: ContentUnit[]) {
  const byTopic = groupBy(sections, (section) => section.groupId || section.id.replace(/:S[1-4]$/u, ""));
  const sets: ContentUnit[][] = [];
  for (const [, group] of byTopic) {
    const sorted = group.sort((a, b) => a.sortKey.localeCompare(b.sortKey, undefined, { numeric: true }));
    const sectionNumbers = new Set(sorted.map((section) => section.part));
    if (!["section1", "section2", "section3", "section4"].every((part) => sectionNumbers.has(part))) continue;
    sets.push(["section1", "section2", "section3", "section4"].map((part) => sorted.find((section) => section.part === part)!));
  }
  return sets.sort((a, b) => a[0].sortKey.localeCompare(b[0].sortKey, undefined, { numeric: true }));
}

export async function buildMockInventoryAndPlan() {
  const [items, qaMap] = await Promise.all([loadQuestionBankItems(), Promise.resolve(loadQaMap())]);
  const bySkill = {
    listening: items.filter((item) => item.skill === "listening"),
    reading: items.filter((item) => item.skill === "reading"),
    writing: items.filter((item) => item.skill === "writing"),
    speaking: items.filter((item) => item.skill === "speaking"),
  };

  const listeningUnits = Array.from(groupBy(bySkill.listening, (item) => `${listeningSetKey(item)}:S${listeningSectionNumber(item)}`).entries())
    .map(([id, group]) => unitFromItems({
      id,
      title: `${group[0]?.topic || "Listening"} Section ${listeningSectionNumber(group[0])}`,
      skill: "listening",
      groupId: listeningSetKey(group[0]),
      part: `section${listeningSectionNumber(group[0])}`,
      items: sortItems(group),
      qaMap,
      requiredAnswers: true,
      requireAudio: true,
      requireTranscript: true,
      requireExactly: 10,
      sortKey: id,
    }));
  const readingUnits = Array.from(groupBy(bySkill.reading, (item) => `${readingSetKey(item)}:${item.passageRef || item.passageTitle || item.topic || item.id}`).entries())
    .map(([id, group]) => unitFromItems({
      id,
      title: group[0]?.passageTitle || group[0]?.subtopic || group[0]?.topic || id,
      skill: "reading",
      groupId: readingSetKey(group[0]),
      items: sortItems(group),
      qaMap,
      requiredAnswers: true,
      sortKey: id,
    }))
    .filter((unit) => unit.questionCount > 0);
  const writingTask1Units = bySkill.writing.filter(isWritingTask1).map((item) => unitFromItems({
    id: item.id,
    title: item.topic || item.typeLabel || "Academic Writing Task 1",
    skill: "writing",
    part: "task1",
    items: [item],
    qaMap,
    requiredPrompts: true,
    sortKey: item.id,
  }));
  const writingTask2Units = bySkill.writing.filter(isWritingTask2).map((item) => unitFromItems({
    id: item.id,
    title: item.topic || item.typeLabel || "Academic Writing Task 2",
    skill: "writing",
    part: "task2",
    items: [item],
    qaMap,
    requiredPrompts: true,
    sortKey: item.id,
  }));
  const speakingSetGroups = Array.from(groupBy(bySkill.speaking, speakingSetKey).entries());
  const speakingUnits = speakingSetGroups.flatMap(([setId, group]) => {
    const byPart = groupBy(group, speakingPart);
    return (["part1", "part2", "part3"] as const).map((part) => {
      const partItems = sortItems(byPart.get(part) || []);
      return unitFromItems({
        id: `${setId}:${part}`,
        title: `${group[0]?.topic || "Speaking"} ${part.toUpperCase()}`,
        skill: "speaking",
        part,
        items: partItems,
        qaMap,
        requiredPrompts: true,
        sortKey: `${setId}:${part}`,
      });
    });
  });

  const listeningSplit = splitUnits(listeningUnits);
  const readingSplit = splitUnits(readingUnits);
  const task1Split = splitUnits(writingTask1Units);
  const task2Split = splitUnits(writingTask2Units);
  const speakingPart1Split = splitUnits(speakingUnits.filter((unit) => unit.part === "part1"));
  const speakingPart2Split = splitUnits(speakingUnits.filter((unit) => unit.part === "part2"));
  const speakingPart3Split = splitUnits(speakingUnits.filter((unit) => unit.part === "part3"));
  const listeningSetsValid = makeListeningSets(listeningSplit.valid);
  const listeningSetsDraft = makeListeningSets(listeningSplit.draft);
  const readingSetsValid = makeReadingSets(readingSplit.valid);
  const readingSetsDraft = makeReadingSets(readingSplit.draft);
  const validCounts = {
    listening: listeningSetsValid.length,
    reading: readingSetsValid.length,
    writing: Math.min(task1Split.valid.length, task2Split.valid.length),
    speaking: Math.min(speakingPart1Split.valid.length, speakingPart2Split.valid.length, speakingPart3Split.valid.length),
  };
  const draftCounts = {
    listening: listeningSetsDraft.length,
    reading: readingSetsDraft.length,
    writing: Math.min(task1Split.draft.length, task2Split.draft.length),
    speaking: Math.min(speakingPart1Split.draft.length, speakingPart2Split.draft.length, speakingPart3Split.draft.length),
  };
  const publishableMockCount = Math.min(...Object.values(validCounts));
  const draftMockCount = Math.min(...Object.values(draftCounts));
  const bottleneckSkill = Object.entries(validCounts).sort((a, b) => a[1] - b[1])[0]?.[0] || "unknown";

  const inventory: MockInventory = {
    generatedAt: new Date().toISOString(),
    totals: {
      listening: bySkill.listening.length,
      reading: bySkill.reading.length,
      writing: bySkill.writing.length,
      speaking: bySkill.speaking.length,
    },
    listening: {
      totalSections: listeningUnits.length,
      sectionsWithExactly10Questions: listeningUnits.filter((unit) => unit.questionCount === 10).length,
      sectionsWithCompleteAnswerKeys: listeningUnits.filter((unit) => !unit.draftBlockers.includes("missing_answer_key")).length,
      sectionsWithScriptOrTranscript: listeningUnits.filter((unit) => Boolean(unit.transcript)).length,
      sectionsWithAudioUrl: listeningUnits.filter((unit) => Boolean(unit.audioUrl)).length,
      sectionsWithAudioStatusApproved: listeningSplit.valid.length,
      blockedByMissingAudio: listeningUnits.filter((unit) => unit.draftBlockers.includes("missing_audio")).length,
      blockedByUnapprovedAudio: listeningUnits.filter((unit) => unit.draftBlockers.includes("unapproved_or_missing_audio")).length,
      blockedByMissingAnswerKey: listeningUnits.filter((unit) => unit.draftBlockers.includes("missing_answer_key")).length,
      blockedByQaIssue: listeningUnits.filter((unit) => unit.blockers.length || unit.draftBlockers.some((blocker) => blocker.startsWith("qa_"))).length,
      validFullSets: validCounts.listening,
      draftFullSets: draftCounts.listening,
    },
    reading: {
      totalPassages: readingUnits.length,
      passagesWithQuestions: readingUnits.filter((unit) => unit.questionCount > 0).length,
      passagesWithCompleteAnswerKeys: readingUnits.filter((unit) => !unit.draftBlockers.includes("missing_answer_key")).length,
      passagesWithQaPassOrManualApproval: readingSplit.valid.length,
      blockedByAnswerMismatch: readingUnits.filter((unit) => unit.blockers.includes("answer_mismatch")).length,
      blockedByMissingAnswerKey: readingUnits.filter((unit) => unit.draftBlockers.includes("missing_answer_key")).length,
      blockedByCriticalQa: readingUnits.filter((unit) => unit.blockers.includes("critical_qa")).length,
      possibleFullSets: makeReadingSets(readingUnits.filter((unit) => unit.status !== "blocked")).length,
      strictValidFullSets: validCounts.reading,
      draftFullSets: draftCounts.reading,
    },
    writing: {
      totalTask1Prompts: writingTask1Units.length,
      validTask1Prompts: task1Split.valid.length,
      totalTask2Prompts: writingTask2Units.length,
      validTask2Prompts: task2Split.valid.length,
      blockedPrompts: task1Split.blocked.length + task2Split.blocked.length,
      validFullSets: validCounts.writing,
      draftFullSets: draftCounts.writing,
    },
    speaking: {
      totalPart1Sets: speakingPart1Split.valid.length + speakingPart1Split.draft.length + speakingPart1Split.blocked.length,
      totalPart2CueCards: speakingPart2Split.valid.length + speakingPart2Split.draft.length + speakingPart2Split.blocked.length,
      totalPart3Sets: speakingPart3Split.valid.length + speakingPart3Split.draft.length + speakingPart3Split.blocked.length,
      validPart1Sets: speakingPart1Split.valid.length,
      validPart2CueCards: speakingPart2Split.valid.length,
      validPart3Sets: speakingPart3Split.valid.length,
      validFullSets: validCounts.speaking,
      draftFullSets: draftCounts.speaking,
      duplicateGroups: Math.max(0, speakingSetGroups.length - new Set(speakingSetGroups.map(([key]) => key)).size),
      blockedPrompts: speakingPart1Split.blocked.length + speakingPart2Split.blocked.length + speakingPart3Split.blocked.length,
    },
    mockTestCapacity: {
      publishableMockCount,
      draftMockCount,
      bottleneckSkill,
      formula: `min(listening=${validCounts.listening}, reading=${validCounts.reading}, writing=${validCounts.writing}, speaking=${validCounts.speaking}) = ${publishableMockCount}`,
    },
    units: {
      listeningValid: listeningSplit.valid,
      listeningDraft: listeningSplit.draft,
      listeningBlocked: listeningSplit.blocked,
      readingValid: readingSplit.valid,
      readingDraft: readingSplit.draft,
      readingBlocked: readingSplit.blocked,
      writingTask1Valid: task1Split.valid,
      writingTask1Draft: task1Split.draft,
      writingTask1Blocked: task1Split.blocked,
      writingTask2Valid: task2Split.valid,
      writingTask2Draft: task2Split.draft,
      writingTask2Blocked: task2Split.blocked,
      speakingPart1Valid: speakingPart1Split.valid,
      speakingPart1Draft: speakingPart1Split.draft,
      speakingPart1Blocked: speakingPart1Split.blocked,
      speakingPart2Valid: speakingPart2Split.valid,
      speakingPart2Draft: speakingPart2Split.draft,
      speakingPart2Blocked: speakingPart2Split.blocked,
      speakingPart3Valid: speakingPart3Split.valid,
      speakingPart3Draft: speakingPart3Split.draft,
      speakingPart3Blocked: speakingPart3Split.blocked,
      readingSetsValid,
      readingSetsDraft,
      listeningSetsValid,
      listeningSetsDraft,
    },
  };
  const plan = buildPlan(inventory);
  return { inventory, plan };
}

function contentHashFor(parts: string[]) {
  return createHash("sha256").update(parts.join("|")).digest("hex").slice(0, 16);
}

function buildPlan(inventory: MockInventory): MockPlanEntry[] {
  const maxDraft = inventory.mockTestCapacity.draftMockCount;
  const readyCount = inventory.mockTestCapacity.publishableMockCount;
  const plan: MockPlanEntry[] = [];
  for (let index = 0; index < maxDraft; index += 1) {
    const ready = index < readyCount;
    const listening = ready ? inventory.units.listeningSetsValid[index] : inventory.units.listeningSetsDraft[index];
    const reading = ready ? inventory.units.readingSetsValid[index] : inventory.units.readingSetsDraft[index];
    const task1 = ready ? inventory.units.writingTask1Valid[index] : inventory.units.writingTask1Draft[index];
    const task2 = ready ? inventory.units.writingTask2Valid[index] : inventory.units.writingTask2Draft[index];
    const part1 = ready ? inventory.units.speakingPart1Valid[index] : inventory.units.speakingPart1Draft[index];
    const part2 = ready ? inventory.units.speakingPart2Valid[index] : inventory.units.speakingPart2Draft[index];
    const part3 = ready ? inventory.units.speakingPart3Valid[index] : inventory.units.speakingPart3Draft[index];
    if (!listening || !reading || !task1 || !task2 || !part1 || !part2 || !part3) continue;
    const usedUnits = [...listening, ...reading, task1, task2, part1, part2, part3];
    const audioBlockers = Array.from(new Set(listening.flatMap((unit) => unit.draftBlockers.filter((blocker) => blocker.includes("audio")))));
    const qaBlockers = Array.from(new Set(usedUnits.flatMap((unit) => [...unit.blockers, ...unit.draftBlockers.filter((blocker) => blocker.startsWith("qa_") || blocker.includes("human") || blocker.includes("critical"))])));
    const readinessBlockers = Array.from(new Set(usedUnits.flatMap((unit) => unit.status === "valid" ? [] : [...unit.blockers, ...unit.draftBlockers])));
    const status: MockPlanEntry["status"] = ready ? "ready" : audioBlockers.length ? "needs_audio" : qaBlockers.length ? "needs_qa" : readinessBlockers.length ? "draft" : "ready";
    const contentIds = usedUnits.flatMap((unit) => unit.questionIds);
    plan.push({
      index: index + 1,
      mockTestCode: `IELTS-TM-MOCK-${String(index + 1).padStart(3, "0")}`,
      title: `IELTS THUY MINH Academic Mock Test ${String(index + 1).padStart(3, "0")}`,
      status,
      contentHash: contentHashFor(contentIds),
      listeningSectionIds: listening.map((unit) => unit.id),
      readingPassageIds: reading.map((unit) => unit.id),
      writingTask1Id: task1.id,
      writingTask2Id: task2.id,
      speakingPart1Id: part1.id,
      speakingPart2Id: part2.id,
      speakingPart3Id: part3.id,
      questionCounts: {
        listening: listening.reduce((sum, unit) => sum + unit.questionCount, 0),
        reading: reading.reduce((sum, unit) => sum + unit.questionCount, 0),
        writing: task1.questionCount + task2.questionCount,
        speaking: part1.questionCount + part2.questionCount + part3.questionCount,
        total: contentIds.length,
      },
      readinessBlockers,
      qaBlockers,
      audioBlockers,
    });
  }
  return plan;
}

export function assertNoPlanReuse(plan: MockPlanEntry[]) {
  const seen = new Map<string, string>();
  for (const entry of plan) {
    const units = [
      ...entry.listeningSectionIds,
      ...entry.readingPassageIds,
      entry.writingTask1Id,
      entry.writingTask2Id,
      entry.speakingPart1Id,
      entry.speakingPart2Id,
      entry.speakingPart3Id,
    ];
    for (const unit of units) {
      const prior = seen.get(unit);
      if (prior) throw new Error(`Content unit ${unit} is reused by ${prior} and ${entry.mockTestCode}.`);
      seen.set(unit, entry.mockTestCode);
    }
  }
}

export function writeInventoryReports(inventory: MockInventory) {
  ensureReportDir();
  writeContentQaSnapshot("content-qa-before.md", "before maximum mock generation");
  const inv = { ...inventory, units: undefined };
  writeJson("inventory.json", inv);
  writeCsv("capacity.csv", [
    ["skill", "publishableFullSets", "draftFullSets"],
    ["listening", inventory.listening.validFullSets, inventory.listening.draftFullSets],
    ["reading", inventory.reading.strictValidFullSets, inventory.reading.draftFullSets],
    ["writing", inventory.writing.validFullSets, inventory.writing.draftFullSets],
    ["speaking", inventory.speaking.validFullSets, inventory.speaking.draftFullSets],
    ["mock", inventory.mockTestCapacity.publishableMockCount, inventory.mockTestCapacity.draftMockCount],
  ]);
  fs.writeFileSync(path.join(reportDir, "inventory.md"), [
    "# Maximum mock inventory",
    "",
    `Generated at: ${inventory.generatedAt}`,
    "",
    `Disclaimer: ${safeDisclaimer}`,
    "",
    "## Capacity",
    `- Strict publishable mocks: ${inventory.mockTestCapacity.publishableMockCount}`,
    `- Draft structural mocks: ${inventory.mockTestCapacity.draftMockCount}`,
    `- Bottleneck skill: ${inventory.mockTestCapacity.bottleneckSkill}`,
    `- Formula: ${inventory.mockTestCapacity.formula}`,
    "",
    "## Listening",
    `- Total sections: ${inventory.listening.totalSections}`,
    `- Exactly 10 questions: ${inventory.listening.sectionsWithExactly10Questions}`,
    `- Complete answer keys: ${inventory.listening.sectionsWithCompleteAnswerKeys}`,
    `- Script/transcript present: ${inventory.listening.sectionsWithScriptOrTranscript}`,
    `- Audio URL present: ${inventory.listening.sectionsWithAudioUrl}`,
    `- Approved/valid sections: ${inventory.listening.sectionsWithAudioStatusApproved}`,
    `- Full valid sets: ${inventory.listening.validFullSets}`,
    "",
    "## Reading",
    `- Total passages: ${inventory.reading.totalPassages}`,
    `- Strict valid full sets: ${inventory.reading.strictValidFullSets}`,
    `- Draft full sets: ${inventory.reading.draftFullSets}`,
    "",
    "## Writing",
    `- Task 1 prompts: ${inventory.writing.totalTask1Prompts}`,
    `- Valid Task 1 prompts: ${inventory.writing.validTask1Prompts}`,
    `- Task 2 prompts: ${inventory.writing.totalTask2Prompts}`,
    `- Valid Task 2 prompts: ${inventory.writing.validTask2Prompts}`,
    `- Valid full sets: ${inventory.writing.validFullSets}`,
    "",
    "## Speaking",
    `- Part 1 sets: ${inventory.speaking.totalPart1Sets}`,
    `- Part 2 cue cards: ${inventory.speaking.totalPart2CueCards}`,
    `- Part 3 sets: ${inventory.speaking.totalPart3Sets}`,
    `- Valid full sets: ${inventory.speaking.validFullSets}`,
    "",
  ].join("\n"), "utf8");
  fs.writeFileSync(path.join(reportDir, "blockers.md"), [
    "# Mock generation blockers",
    "",
    `- Listening missing audio sections: ${inventory.listening.blockedByMissingAudio}`,
    `- Listening unapproved/missing audio sections: ${inventory.listening.blockedByUnapprovedAudio}`,
    `- Listening missing answer key sections: ${inventory.listening.blockedByMissingAnswerKey}`,
    `- Listening QA issue sections: ${inventory.listening.blockedByQaIssue}`,
    `- Reading answer mismatch passages: ${inventory.reading.blockedByAnswerMismatch}`,
    `- Reading missing answer key passages: ${inventory.reading.blockedByMissingAnswerKey}`,
    `- Reading critical QA passages: ${inventory.reading.blockedByCriticalQa}`,
    `- Writing blocked prompts: ${inventory.writing.blockedPrompts}`,
    `- Speaking blocked prompts: ${inventory.speaking.blockedPrompts}`,
    "",
  ].join("\n"), "utf8");
}

function planRows(plan: MockPlanEntry[]) {
  return [
    ["mockTestCode", "title", "status", "listeningSectionIds", "readingPassageIds", "writingTask1Id", "writingTask2Id", "speakingPart1Id", "speakingPart2Id", "speakingPart3Id", "questionCounts", "readinessBlockers", "qaBlockers", "audioBlockers", "contentHash"],
    ...plan.map((entry) => [
      entry.mockTestCode,
      entry.title,
      entry.status,
      entry.listeningSectionIds.join("|"),
      entry.readingPassageIds.join("|"),
      entry.writingTask1Id,
      entry.writingTask2Id,
      entry.speakingPart1Id,
      entry.speakingPart2Id,
      entry.speakingPart3Id,
      JSON.stringify(entry.questionCounts),
      entry.readinessBlockers.join("|"),
      entry.qaBlockers.join("|"),
      entry.audioBlockers.join("|"),
      entry.contentHash,
    ]),
  ];
}

export function writePlanReports(plan: MockPlanEntry[], inventory: MockInventory) {
  ensureReportDir();
  writeJson("plan.json", { generatedAt: inventory.generatedAt, capacity: inventory.mockTestCapacity, plan });
  writeCsv("plan.csv", planRows(plan));
  writeCsv("publishable-plan.csv", planRows(plan.filter((entry) => entry.status === "ready")));
  writeCsv("draft-plan.csv", planRows(plan.filter((entry) => entry.status !== "ready")));
  const used = new Set(plan.flatMap((entry) => [
    ...entry.listeningSectionIds,
    ...entry.readingPassageIds,
    entry.writingTask1Id,
    entry.writingTask2Id,
    entry.speakingPart1Id,
    entry.speakingPart2Id,
    entry.speakingPart3Id,
  ]));
  const allUnits = [
    ...inventory.units.listeningDraft,
    ...inventory.units.readingDraft,
    ...inventory.units.writingTask1Draft,
    ...inventory.units.writingTask2Draft,
    ...inventory.units.speakingPart1Draft,
    ...inventory.units.speakingPart2Draft,
    ...inventory.units.speakingPart3Draft,
  ];
  writeCsv("unused-content.csv", [
    ["id", "skill", "part", "questionCount", "reason"],
    ...allUnits.filter((unit) => !used.has(unit.id)).map((unit) => [unit.id, unit.skill, unit.part || "", unit.questionCount, "not_needed_after_capacity_bottleneck_or_grouping_rule"]),
  ]);
  const blocked = [
    ...inventory.units.listeningBlocked,
    ...inventory.units.readingBlocked,
    ...inventory.units.writingTask1Blocked,
    ...inventory.units.writingTask2Blocked,
    ...inventory.units.speakingPart1Blocked,
    ...inventory.units.speakingPart2Blocked,
    ...inventory.units.speakingPart3Blocked,
  ];
  writeCsv("blocked-content.csv", [
    ["id", "skill", "part", "questionCount", "blockers", "draftBlockers"],
    ...blocked.map((unit) => [unit.id, unit.skill, unit.part || "", unit.questionCount, unit.blockers.join("|"), unit.draftBlockers.join("|")]),
  ]);
  fs.writeFileSync(path.join(reportDir, "plan.md"), [
    "# Maximum mock generation plan",
    "",
    `Disclaimer: ${safeDisclaimer}`,
    "",
    `- Planned mocks: ${plan.length}`,
    `- Ready mocks: ${plan.filter((entry) => entry.status === "ready").length}`,
    `- Draft/blocked mocks: ${plan.filter((entry) => entry.status !== "ready").length}`,
    `- Formula: ${inventory.mockTestCapacity.formula}`,
    "",
    "No content is reused across planned mocks in strict mode.",
    "",
  ].join("\n"), "utf8");
}

function findUnit(inventory: MockInventory, id: string) {
  const all = [
    ...inventory.units.listeningDraft,
    ...inventory.units.readingDraft,
    ...inventory.units.writingTask1Draft,
    ...inventory.units.writingTask2Draft,
    ...inventory.units.speakingPart1Draft,
    ...inventory.units.speakingPart2Draft,
    ...inventory.units.speakingPart3Draft,
  ];
  return all.find((unit) => unit.id === id);
}

function sectionSettings(unit: ContentUnit, status: MockPlanEntry["status"]) {
  if (unit.skill === "listening") {
    return {
      contentStatus: status === "ready" ? "ready" : status,
      audioStatus: unit.status === "valid" ? "approved" : unit.audioUrl ? "needs_review" : "missing",
      audioUrl: unit.audioUrl || null,
      audioPath: unit.audioUrl || null,
      transcript: unit.transcript || null,
      audioApproved: unit.status === "valid",
      promptsReady: true,
      answerKeysReady: !unit.draftBlockers.includes("missing_answer_key"),
      sourceUnitId: unit.id,
      qaBlockers: unit.blockers,
      readinessBlockers: unit.draftBlockers,
    };
  }
  return {
    contentStatus: status === "ready" ? "ready" : status,
    sourceUnitId: unit.id,
    parts: unit.part ? [unit.part] : undefined,
    promptsReady: !unit.draftBlockers.includes("missing_prompt"),
    answerKeysReady: !unit.draftBlockers.includes("missing_answer_key"),
    qaBlockers: unit.blockers,
    readinessBlockers: unit.draftBlockers,
  };
}

async function createMockFromPlan(entry: MockPlanEntry, inventory: MockInventory, options: { publish: boolean; source: string }) {
  const existing = await prisma.prodMockTest.findFirst({
    where: { metadataJson: { contains: `"contentHash":"${entry.contentHash}"` } },
  });
  if (existing) {
    const validation = await validateMockTestForPublish(existing.id);
    return { action: "existing", mockId: existing.id, title: existing.title, status: existing.status, validation };
  }
  const initialStatus = entry.status === "ready" ? "ready" : entry.status;
  const created = await prisma.prodMockTest.create({
    data: {
      title: entry.title,
      testType: "academic",
      status: initialStatus,
      createdBy: "mock-max-generator",
      metadataJson: JSON.stringify({
        source: options.source,
        generatedBy: "scripts/generate-max-mock-tests.ts",
        mockTestCode: entry.mockTestCode,
        contentHash: entry.contentHash,
        disclaimer: safeDisclaimer,
        readinessBlockers: entry.readinessBlockers,
        qaBlockers: entry.qaBlockers,
        audioBlockers: entry.audioBlockers,
      }),
    },
  });
  const createSection = async (unit: ContentUnit, title: string, skill: Skill, sortOrder: number, timeLimitMinutes: number) => {
    const section = await prisma.prodMockTestSection.create({
      data: {
        mockTestId: created.id,
        skill,
        title,
        sortOrder,
        timeLimitMinutes,
        settingsJson: JSON.stringify(sectionSettings(unit, entry.status)),
      },
    });
    await prisma.prodMockTestQuestion.createMany({
      data: unit.questionIds.map((questionId, index) => ({
        mockTestId: created.id,
        sectionId: section.id,
        questionId,
        sortOrder: index + 1,
      })),
    });
  };
  let sortOrder = 1;
  for (const id of entry.listeningSectionIds) {
    const unit = findUnit(inventory, id);
    if (unit) await createSection(unit, `Listening ${unit.part?.replace("section", "Section ") || ""}`, "listening", sortOrder++, 30);
  }
  for (const id of entry.readingPassageIds) {
    const unit = findUnit(inventory, id);
    if (unit) await createSection(unit, unit.title, "reading", sortOrder++, 60);
  }
  const task1 = findUnit(inventory, entry.writingTask1Id);
  const task2 = findUnit(inventory, entry.writingTask2Id);
  if (task1 && task2) await createSection({ ...task1, questionIds: [...task1.questionIds, ...task2.questionIds], questionCount: 2, id: `${task1.id}+${task2.id}` }, "Academic Writing Task 1 and Task 2", "writing", sortOrder++, 60);
  for (const id of [entry.speakingPart1Id, entry.speakingPart2Id, entry.speakingPart3Id]) {
    const unit = findUnit(inventory, id);
    if (unit) await createSection(unit, `Speaking ${unit.part?.toUpperCase() || ""}`, "speaking", sortOrder++, 14);
  }
  const validation = await validateMockTestForPublish(created.id);
  const finalStatus = options.publish && validation.canPublish ? "published" : validation.canPublish && entry.status === "ready" ? "ready" : entry.status === "ready" ? "needs_qa" : entry.status;
  const updated = await prisma.prodMockTest.update({
    where: { id: created.id },
    data: { status: finalStatus, publishedAt: finalStatus === "published" ? new Date() : null },
  });
  return { action: "created", mockId: created.id, title: updated.title, status: updated.status, validation };
}

export async function runGenerateMaxMocks(options: {
  apply?: boolean;
  includeDrafts?: boolean;
  publishableOnly?: boolean;
  publish?: boolean;
  limit?: number;
  source?: string;
}) {
  const { inventory, plan } = await buildMockInventoryAndPlan();
  writeInventoryReports(inventory);
  writePlanReports(plan, inventory);
  const selected = plan
    .filter((entry) => options.includeDrafts ? true : entry.status === "ready")
    .filter((entry) => options.publishableOnly ? entry.status === "ready" : true)
    .slice(0, options.limit && options.limit > 0 ? options.limit : undefined);
  const results = [];
  for (const entry of selected) {
    if (!options.apply) {
      results.push({ action: "dry_run", mockTestCode: entry.mockTestCode, title: entry.title, status: entry.status, learnerVisible: false, validation: null });
      continue;
    }
    const result = await createMockFromPlan(entry, inventory, { publish: Boolean(options.publish), source: options.source || "max_mock_generator" });
    results.push({
      action: result.action,
      mockTestCode: entry.mockTestCode,
      mockId: result.mockId,
      title: result.title,
      status: result.status,
      learnerVisible: result.status === "published" && result.validation.canPublish,
      validation: result.validation,
      blockers: result.validation.missing,
    });
  }
  writeJson("generated.json", { generatedAt: new Date().toISOString(), dryRun: !options.apply, selected: selected.length, results });
  writeContentQaSnapshot("content-qa-after.md", "after maximum mock generation");
  writeCsv("generated.csv", [
    ["action", "mockTestCode", "mockId", "title", "status", "learnerVisible", "blockers"],
    ...results.map((result) => [result.action, result.mockTestCode, "mockId" in result ? result.mockId : "", result.title, result.status, result.learnerVisible, "blockers" in result ? (result.blockers || []).join("|") : ""]),
  ]);
  writeCsv("validator-results.csv", [
    ["mockTestCode", "mockId", "canPublish", "missing", "warnings"],
    ...results.map((result) => {
      const validation = "validation" in result ? result.validation : null;
      return [result.mockTestCode, "mockId" in result ? result.mockId : "", validation?.canPublish ?? "", validation?.missing?.join("|") || "", validation?.warnings?.join("|") || ""];
    }),
  ]);
  writeCsv("learner-ready-mocks.csv", [
    ["mockTestCode", "mockId", "title", "status"],
    ...results.filter((result) => result.learnerVisible).map((result) => [result.mockTestCode, "mockId" in result ? result.mockId : "", result.title, result.status]),
  ]);
  writeCsv("draft-mocks.csv", [
    ["mockTestCode", "mockId", "title", "status", "blockers"],
    ...results.filter((result) => !result.learnerVisible).map((result) => [result.mockTestCode, "mockId" in result ? result.mockId : "", result.title, result.status, "blockers" in result ? (result.blockers || []).join("|") : "not_applied"]),
  ]);
  fs.writeFileSync(path.join(reportDir, "generated.md"), [
    "# Generated maximum mock tests",
    "",
    `Dry run: ${!options.apply}`,
    `Selected mocks: ${selected.length}`,
    `Learner-ready published mocks: ${results.filter((result) => result.learnerVisible).length}`,
    `Draft/non-visible mocks: ${results.filter((result) => !result.learnerVisible).length}`,
    "",
  ].join("\n"), "utf8");
  return { inventory, plan, selected, results };
}

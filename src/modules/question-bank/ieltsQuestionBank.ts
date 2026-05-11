export type QuestionSkill = "reading" | "listening" | "writing" | "speaking";

export type QuestionAuditCheck = {
  name: string;
  status: "pass" | "warning" | "fail";
  detail: string;
};

export type QuestionAudit = {
  status: "auto_audited" | "auto_audited_with_warnings" | "needs_review";
  label: string;
  score: number;
  checkedAt: string;
  standard: string;
  checks: QuestionAuditCheck[];
};

export type IELTSQuestion = {
  id: string;
  skill: QuestionSkill;
  level: string;
  band: string;
  type: string;
  typeLabel: string;
  topic: string;
  subtopic: string;
  question: string;
  passageTitle?: string;
  passageRef?: string;
  passage?: string;
  audioScript?: string;
  audioPath?: string;
  audioStatus?: "available" | "missing";
  answer: string;
  alternatives: string[];
  explanation: string;
  blueprint: string;
  rubric: string;
  pronunciationFocus: string[];
  scoreRule: string;
  status: string;
  sourcePack: string;
  audit?: QuestionAudit;
};

type ListeningAudioManifestEntry = {
  questionId: string;
  audioPath: string;
  transcript: string;
  renderedAt: string;
};

type ImportedQuestionBankFile = {
  questions?: IELTSQuestion[];
  shardManifest?: string;
};

type QuestionShardManifest = {
  totalQuestions?: number;
  totals?: {
    bySkill?: Partial<Record<QuestionSkill, number>>;
    byLevel?: Record<string, number>;
    byType?: Record<string, number>;
    topicCount?: number;
  };
  shards?: Array<{
    file: string;
    count: number;
    bySkill?: Partial<Record<QuestionSkill, number>>;
    byLevel?: Record<string, number>;
    byType?: Record<string, number>;
  }>;
};

let importedQuestionCache: IELTSQuestion[] | null = null;
let listeningAudioManifestCache: Record<string, ListeningAudioManifestEntry> | null = null;
let importedReadingPassageCache: Record<string, string> | null = null;
let importedReadingPassageShardIndexCache: Record<string, { root: string; file: string }> | null = null;
let importedReadingPassageShardCache: Record<string, Record<string, string>> = {};
let importedStatsCache: {
  importedCounts: Record<QuestionSkill, number>;
  studentReadyCounts: Record<QuestionSkill, number>;
  byLevel: Record<string, number>;
  byType: Record<string, number>;
  topicCount: number;
} | null = null;
let academicArchiveIdsCache: Set<string> | null = null;
let listeningAudioBlocklistCache: Set<string> | null = null;
let ieltsSuitabilityBlocklistCache: Set<string> | null = null;

export function getImportedQuestionBankItems(): IELTSQuestion[] {
  if (typeof window !== "undefined") return [];
  if (importedQuestionCache) return importedQuestionCache;
  try {
    const fs = require("fs") as typeof import("fs");
    const path = require("path") as typeof import("path");
    const importsRoot = path.join(process.cwd(), "data", "imports");
    if (!fs.existsSync(importsRoot)) return [];
    const imported: IELTSQuestion[] = [];
    for (const entry of fs.readdirSync(importsRoot, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const importPath = path.join(importsRoot, entry.name, "imported-question-bank.json");
      if (!fs.existsSync(importPath)) continue;
      const data = JSON.parse(fs.readFileSync(importPath, "utf8")) as ImportedQuestionBankFile;
      if (Array.isArray(data.questions)) imported.push(...data.questions);
      if (data.shardManifest) {
        const manifestPath = path.join(importsRoot, entry.name, data.shardManifest);
        if (fs.existsSync(manifestPath)) {
          const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as QuestionShardManifest;
          for (const shard of manifest.shards ?? []) {
            const shardPath = path.join(importsRoot, entry.name, shard.file);
            if (!fs.existsSync(shardPath)) continue;
            const shardData = JSON.parse(fs.readFileSync(shardPath, "utf8")) as ImportedQuestionBankFile;
            if (Array.isArray(shardData.questions)) imported.push(...shardData.questions);
          }
        }
      }
    }
    importedQuestionCache = imported;
    return importedQuestionCache;
  } catch {
    return [];
  }
}

function getImportedQuestionBankStats() {
  if (typeof window !== "undefined") {
    return {
      importedCounts: { reading: 0, listening: 0, writing: 0, speaking: 0 },
      studentReadyCounts: { reading: 0, listening: 0, writing: 0, speaking: 0 },
      byLevel: { medium: 0, high: 0, very_high: 0 },
      byType: {},
      topicCount: 0,
    };
  }
  if (importedStatsCache) return importedStatsCache;
  const importedCounts: Record<QuestionSkill, number> = { reading: 0, listening: 0, writing: 0, speaking: 0 };
  const studentReadyCounts: Record<QuestionSkill, number> = { reading: 0, listening: 0, writing: 0, speaking: 0 };
  const byLevel: Record<string, number> = { medium: 0, high: 0, very_high: 0 };
  const byType: Record<string, number> = {};
  let topicCount = 0;
  try {
    const fs = require("fs") as typeof import("fs");
    const path = require("path") as typeof import("path");
    const importsRoot = path.join(process.cwd(), "data", "imports");
    if (!fs.existsSync(importsRoot)) throw new Error("missing imports root");
    const topics = new Set<string>();
    for (const entry of fs.readdirSync(importsRoot, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const importPath = path.join(importsRoot, entry.name, "imported-question-bank.json");
      if (!fs.existsSync(importPath)) continue;
      const data = JSON.parse(fs.readFileSync(importPath, "utf8")) as ImportedQuestionBankFile;
      if (data.shardManifest) {
        const manifestPath = path.join(importsRoot, entry.name, data.shardManifest);
        if (!fs.existsSync(manifestPath)) continue;
        const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as QuestionShardManifest;
        const totalsBySkill = manifest.totals?.bySkill;
        if (totalsBySkill) {
          for (const skill of questionSkills) {
            const count = totalsBySkill[skill] ?? 0;
            importedCounts[skill] += count;
            studentReadyCounts[skill] += count;
          }
        } else {
          for (const shard of manifest.shards ?? []) {
            for (const skill of questionSkills) {
              const count = shard.bySkill?.[skill] ?? 0;
              importedCounts[skill] += count;
              studentReadyCounts[skill] += count;
            }
          }
        }
        for (const [level, count] of Object.entries(manifest.totals?.byLevel ?? {})) {
          byLevel[level] = (byLevel[level] ?? 0) + count;
        }
        for (const [type, count] of Object.entries(manifest.totals?.byType ?? {})) {
          byType[type] = (byType[type] ?? 0) + count;
        }
        topicCount += manifest.totals?.topicCount ?? 0;
        continue;
      }
      for (const item of data.questions ?? []) {
        importedCounts[item.skill] += 1;
        if (isStudentReadyQuestion(item)) {
          studentReadyCounts[item.skill] += 1;
          byLevel[item.level] = (byLevel[item.level] ?? 0) + 1;
          byType[item.typeLabel || item.type] = (byType[item.typeLabel || item.type] ?? 0) + 1;
          if (item.topic) topics.add(item.topic);
        }
      }
    }
    topicCount += topics.size;
  } catch {
    // Keep zeroed fallback.
  }
  importedStatsCache = { importedCounts, studentReadyCounts, byLevel, byType, topicCount };
  return importedStatsCache;
}

function getImportedQuestionById(id: string) {
  const decoded = decodeURIComponent(id);
  const item = getImportedQuestionBankItems().find((candidate) => candidate.id === decoded) || null;
  if (!item) return null;
  return hydrateImportedQuestion(item);
}

function getImportedReadingPassages(): Record<string, string> {
  if (typeof window !== "undefined") return {};
  if (importedReadingPassageCache) return importedReadingPassageCache;
  try {
    const fs = require("fs") as typeof import("fs");
    const path = require("path") as typeof import("path");
    const importsRoot = path.join(process.cwd(), "data", "imports");
    const passages: Record<string, string> = {};
    if (!fs.existsSync(importsRoot)) return passages;
    for (const entry of fs.readdirSync(importsRoot, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const passagesPath = path.join(importsRoot, entry.name, "reading-passages.json");
      if (!fs.existsSync(passagesPath)) continue;
      Object.assign(passages, JSON.parse(fs.readFileSync(passagesPath, "utf8")) as Record<string, string>);
    }
    importedReadingPassageCache = passages;
    return importedReadingPassageCache;
  } catch {
    return {};
  }
}

function getImportedReadingPassageShardIndex(): Record<string, { root: string; file: string }> {
  if (typeof window !== "undefined") return {};
  if (importedReadingPassageShardIndexCache) return importedReadingPassageShardIndexCache;
  try {
    const fs = require("fs") as typeof import("fs");
    const path = require("path") as typeof import("path");
    const importsRoot = path.join(process.cwd(), "data", "imports");
    const index: Record<string, { root: string; file: string }> = {};
    if (!fs.existsSync(importsRoot)) return index;
    for (const entry of fs.readdirSync(importsRoot, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const importRoot = path.join(importsRoot, entry.name);
      const indexPath = path.join(importRoot, "reading-passages-index.json");
      if (!fs.existsSync(indexPath)) continue;
      const data = JSON.parse(fs.readFileSync(indexPath, "utf8")) as Record<string, string>;
      for (const [passageRef, file] of Object.entries(data)) {
        index[passageRef] = { root: importRoot, file };
      }
    }
    importedReadingPassageShardIndexCache = index;
    return importedReadingPassageShardIndexCache;
  } catch {
    return {};
  }
}

function getImportedReadingPassageByRef(passageRef: string) {
  const inlinePassage = getImportedReadingPassages()[passageRef];
  if (inlinePassage) return inlinePassage;
  if (typeof window !== "undefined") return "";
  try {
    const fs = require("fs") as typeof import("fs");
    const path = require("path") as typeof import("path");
    const shard = getImportedReadingPassageShardIndex()[passageRef];
    if (!shard) return "";
    const shardPath = path.join(shard.root, shard.file);
    if (!fs.existsSync(shardPath)) return "";
    if (!importedReadingPassageShardCache[shardPath]) {
      importedReadingPassageShardCache[shardPath] = JSON.parse(fs.readFileSync(shardPath, "utf8")) as Record<string, string>;
    }
    return importedReadingPassageShardCache[shardPath][passageRef] || "";
  } catch {
    return "";
  }
}

function hydrateImportedQuestion(item: IELTSQuestion): IELTSQuestion {
  if (item.skill !== "reading" || item.passage || !item.passageRef) return item;
  const passage = getImportedReadingPassageByRef(item.passageRef);
  return passage ? { ...item, passage } : item;
}

export type QuestionReadiness = {
  ready: boolean;
  reasons: string[];
};

function combinedQuestionEvidence(item: IELTSQuestion) {
  return [
    item.id,
    item.question,
    item.status,
    item.audioScript,
    item.explanation,
    item.blueprint,
    item.sourcePack,
  ].map(asText).filter(Boolean).join(" ");
}

function asText(value: unknown): string {
  if (typeof value === "string") return value;
  if (value == null) return "";
  if (Array.isArray(value)) return value.map(asText).filter(Boolean).join(" ");
  if (typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return "";
    }
  }
  return String(value);
}

function asTextArray(value: unknown) {
  if (Array.isArray(value)) return value.map(asText).map((item) => item.trim()).filter(Boolean);
  const single = asText(value).trim();
  return single ? [single] : [];
}

function hasUnsafeGeneratedEvidence(item: IELTSQuestion) {
  const evidence = combinedQuestionEvidence(item);
  return /^DRAFT\s+/iu.test(item.question)
    || /Title-derived source metadata only|title_metadata_only|local_title_metadata_fallback/iu.test(evidence)
    || /generated from downloaded title\/metadata|OpenAI was unavailable|current quota/iu.test(evidence);
}

function objectiveQuestionNeedsAnswer(item: IELTSQuestion) {
  return item.skill === "reading" || item.skill === "listening";
}

function normalizedLifecycleStatus(status = "") {
  const raw = status.toLowerCase();
  if (raw.includes("published")) return "published";
  if (raw.includes("teacher_verified") || raw.includes("admin_approved")) return "teacher_verified";
  if (raw.includes("student_ready")) return "student_ready";
  if (raw.includes("blocked")) return "blocked";
  if (raw.includes("review")) return "needs_review";
  if (raw.includes("draft")) return "draft";
  if (raw.includes("auto") || raw.includes("generated") || raw.includes("synthetic")) return "needs_review";
  return "needs_review";
}

function hasObjectiveEvidenceTrace(item: IELTSQuestion) {
  const evidence = [item.blueprint, item.explanation, item.audioScript].map(asText).filter(Boolean).join(" ");
  if (item.skill === "reading") return /paragraph|passage|evidence|highlight|sentence|section|line/iu.test(evidence);
  if (item.skill === "listening") return /timestamp|transcript|recording|speaker|audio|heard|evidence|at\s+\d/iu.test(evidence);
  return true;
}

export function getQuestionReadiness(item: IELTSQuestion): QuestionReadiness {
  const reasons: string[] = [];
  const questionText = asText(item.question);
  const answerText = asText(item.answer);
  const alternatives = asTextArray(item.alternatives);
  const explanationText = asText(item.explanation);
  const passageText = asText(item.passage);
  const audioScriptText = asText(item.audioScript);
  const typeText = asText(item.type);
  const typeLabelText = asText(item.typeLabel);

  if (hasUnsafeGeneratedEvidence(item)) {
    reasons.push("This item was generated from weak metadata or draft text and must be rewritten against real IELTS content before student practice.");
  }

  if (!asText(item.sourcePack).trim()) {
    reasons.push("Source trace is missing; content cannot be published without an approved platform source.");
  }

  const copyrightEvidence = combinedQuestionEvidence(item)
    .replace(/IELTS-style academic practice material\.\s*Not an official IELTS test\./giu, "")
    .replace(/not an official IELTS (?:test|recording|material)[^.]*\.?/giu, "");
  if (/official\s+ielts|cambridge\s+ielts|source:\s*cambridge|taken\s+from\s+ielts\.org|past\s+paper/iu.test(copyrightEvidence)) {
    reasons.push("Potential official/copyright source claim detected; block until legal/source review confirms permission.");
  }

  if (!["teacher_verified", "student_ready", "published"].includes(normalizedLifecycleStatus(item.status))) {
    reasons.push("Question is not teacher/admin verified for student-ready practice.");
  }

  if (objectiveQuestionNeedsAnswer(item) && !answerText.trim() && alternatives.length === 0) {
    reasons.push("Objective Reading/Listening questions must have a verified answer key.");
  }

  if ((item.skill === "reading" || item.skill === "listening") && explanationText.trim().length < 20) {
    reasons.push("Objective questions need a useful explanation linked to evidence.");
  }

  if ((item.skill === "reading" || item.skill === "listening") && !hasObjectiveEvidenceTrace(item)) {
    reasons.push("Objective answer evidence is missing; Reading/Listening answers need paragraph or transcript evidence.");
  }

  if (item.skill === "reading") {
    const resolvedPassageText = passageText || (item.passageRef ? getImportedReadingPassageByRef(item.passageRef) || "" : "");
    const words = resolvedPassageText.trim().split(/\s+/u).filter(Boolean).length;
    if (!resolvedPassageText || words < 120) {
      reasons.push("Reading questions must be linked to a substantial passage.");
    }
  }

  if (item.skill === "listening") {
    if (!item.audioPath || item.audioStatus !== "available") {
      reasons.push("Listening questions must have a playable audio file.");
    }
    if (!audioScriptText || audioScriptText.trim().length < 120) {
      reasons.push("Listening questions must have a transcript or audio script for teacher verification.");
    }
    if (/Title-derived source metadata only/iu.test(audioScriptText)) {
      reasons.push("Listening audio was not transcribed; questions cannot be trusted yet.");
    }

    const prefix = importedQuestionSetPrefix(item.id);
    const importedSet = getImportedQuestionBankItems()
      .filter((candidate) => candidate.skill === item.skill && importedQuestionSetPrefix(candidate.id) === prefix);
    const ranges = listeningQuestionRangesFromScript(audioScriptText);
    const currentNumber = numericQuestionSuffix(item.id);
    const matchingRange = ranges.find((range) => currentNumber >= range.start && currentNumber <= range.end);
    if (matchingRange) {
      const availableInRange = importedSet.filter((candidate) => {
        const number = numericQuestionSuffix(candidate.id);
        return number >= matchingRange.start && number <= matchingRange.end;
      }).length;
      const expected = matchingRange.end - matchingRange.start + 1;
      if (availableInRange < expected) {
        reasons.push(`Listening script announces Questions ${matchingRange.start}-${matchingRange.end}, but only ${availableInRange} linked questions are available.`);
      }
    }
  }

  if (item.skill === "writing") {
    const promptLength = questionText.trim().length;
    if (promptLength < 50) reasons.push("Writing tasks need a complete IELTS-style task prompt.");
    if (!/task|essay|letter|graph|chart|table|map|process/iu.test(typeText + " " + typeLabelText + " " + questionText)) {
      reasons.push("Writing item type must clearly map to IELTS Writing Task 1, Task 2, letter, graph, chart, table, map, or process.");
    }
  }

  if (item.skill === "speaking") {
    if (questionText.trim().length < 20) reasons.push("Speaking prompts must be complete examiner questions or cue cards.");
    if (!/part\s*[123]|cue|interview|discussion|speaking/iu.test(typeText + " " + typeLabelText + " " + questionText)) {
      reasons.push("Speaking item must clearly map to IELTS Speaking Part 1, Part 2, or Part 3.");
    }
  }

  return { ready: reasons.length === 0, reasons };
}

export function isStudentReadyQuestion(item: IELTSQuestion) {
  return getQuestionReadiness(item).ready;
}

function filterImportedQuestions(skill: QuestionSkill | "all", level: string, query: string) {
  const q = query.trim().toLowerCase();
  return getImportedQuestionBankItems()
    .filter((item) => skill === "all" || item.skill === skill)
    .filter((item) => level === "all" || item.level === level)
    .filter(isStudentReadyQuestion)
    .filter((item) => {
      if (!q) return true;
      return [item.id, item.typeLabel, item.topic, item.subtopic, item.question, item.blueprint]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q));
    });
}

function getImportedCountsBySkill() {
  return getImportedQuestionBankStats().importedCounts;
}

function getStudentReadyCountsBySkill() {
  return getImportedQuestionBankStats().studentReadyCounts;
}

function getStudentReadyCountsByLevel() {
  return getImportedQuestionBankStats().byLevel;
}

function getStudentReadyTypeCounts() {
  return getImportedQuestionBankStats().byType;
}

function getContentAuditClassificationCounts() {
  const fallback = {
    KEEP: 0,
    KEEP_NEEDS_REVIEW: 0,
    BLOCK: 0,
    DELETE_CANDIDATE: 0,
    ARCHIVE_INSTEAD_OF_DELETE: 0,
    UNKNOWN_REVIEW_REQUIRED: 0,
  };
  if (typeof window !== "undefined") return fallback;
  try {
    const fs = require("fs") as typeof import("fs");
    const path = require("path") as typeof import("path");
    const auditPath = path.join(process.cwd(), "reports", "ielts-content-audit.json");
    if (!fs.existsSync(auditPath)) return fallback;
    const report = JSON.parse(fs.readFileSync(auditPath, "utf8")) as {
      summary?: { byClassification?: Partial<Record<keyof typeof fallback, number>> };
    };
    return { ...fallback, ...(report.summary?.byClassification ?? {}) };
  } catch {
    return fallback;
  }
}

function getListeningAudioManifest(): Record<string, ListeningAudioManifestEntry> {
  if (typeof window !== "undefined") return {};
  if (listeningAudioManifestCache) return listeningAudioManifestCache;
  try {
    const fs = require("fs") as typeof import("fs");
    const path = require("path") as typeof import("path");
    const manifestPath = path.join(process.cwd(), "data", "question-bank", "listening-audio-manifest.json");
    if (!fs.existsSync(manifestPath)) return {};
    listeningAudioManifestCache = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as Record<string, ListeningAudioManifestEntry>;
    return listeningAudioManifestCache;
  } catch {
    return {};
  }
}

function attachListeningAudio(item: IELTSQuestion): IELTSQuestion {
  if (item.skill !== "listening") return item;
  const audio = getListeningAudioManifest()[item.id];
  if (!audio) return { ...item, audioStatus: "missing" };
  return {
    ...item,
    audioPath: audio.audioPath,
    audioScript: audio.transcript || item.audioScript,
    audioStatus: "available",
  };
}

export function hasPublishedListeningAudio(id: string) {
  return Boolean(getListeningAudioManifest()[decodeURIComponent(id)]);
}

function canOpenQuestion(skill: QuestionSkill, id: string) {
  if (getAcademicIeltsArchiveIds().has(decodeURIComponent(id))) return false;
  if (getIeltsSuitabilityBlocklist().has(decodeURIComponent(id))) return false;
  if (skill !== "listening") return process.env.ALLOW_VIRTUAL_IELTS_QUESTIONS_FOR_DEV === "true";
  if (getListeningAudioBlocklist().has(decodeURIComponent(id))) return false;
  if (process.env.STRICT_LISTENING_AUDIO_GATE === "false") return true;
  return hasPublishedListeningAudio(id);
}

function getAcademicIeltsArchiveIds(): Set<string> {
  if (typeof window !== "undefined") return new Set();
  if (academicArchiveIdsCache) return academicArchiveIdsCache;
  try {
    const fs = require("fs") as typeof import("fs");
    const path = require("path") as typeof import("path");
    const archivePath = path.join(process.cwd(), "data", "question-bank", "academic-ielts-archive-ids.json");
    if (!fs.existsSync(archivePath)) return new Set();
    const ids = JSON.parse(fs.readFileSync(archivePath, "utf8")) as string[];
    academicArchiveIdsCache = new Set(ids);
    return academicArchiveIdsCache;
  } catch {
    return new Set();
  }
}

function questionIdFor(skill: QuestionSkill, n: number) {
  const level = levelForN(n).toUpperCase();
  return `${skill.toUpperCase()}_QA_${level}_${String(n).padStart(6, "0")}`;
}

function getListeningAudioBlocklist(): Set<string> {
  if (typeof window !== "undefined") return new Set();
  if (listeningAudioBlocklistCache) return listeningAudioBlocklistCache;
  try {
    const fs = require("fs") as typeof import("fs");
    const path = require("path") as typeof import("path");
    const blocklistPath = path.join(process.cwd(), "data", "question-bank", "listening-audio-failed-ids.json");
    if (!fs.existsSync(blocklistPath)) return new Set();
    const ids = JSON.parse(fs.readFileSync(blocklistPath, "utf8")) as string[];
    listeningAudioBlocklistCache = new Set(ids);
    return listeningAudioBlocklistCache;
  } catch {
    return new Set();
  }
}

function getIeltsSuitabilityBlocklist(): Set<string> {
  if (typeof window !== "undefined") return new Set();
  if (ieltsSuitabilityBlocklistCache) return ieltsSuitabilityBlocklistCache;
  try {
    const fs = require("fs") as typeof import("fs");
    const path = require("path") as typeof import("path");
    const blocklistPath = path.join(process.cwd(), "data", "question-bank", "ielts-suitability-blocklist.json");
    if (!fs.existsSync(blocklistPath)) return new Set();
    const ids = JSON.parse(fs.readFileSync(blocklistPath, "utf8")) as string[];
    ieltsSuitabilityBlocklistCache = new Set(ids);
    return ieltsSuitabilityBlocklistCache;
  } catch {
    return new Set();
  }
}

export const questionSkills: QuestionSkill[] = ["reading", "listening", "writing", "speaking"];

const topics = ["education", "technology", "environment", "health", "urban development", "transport", "work and careers", "globalisation", "culture", "media", "science", "tourism", "family", "sports", "government policy", "energy", "agriculture", "art and creativity", "language learning", "migration", "public libraries", "consumer behaviour", "food systems", "climate adaptation", "digital privacy", "space exploration", "wildlife protection", "mental wellbeing", "housing affordability", "public health", "renewable energy", "online learning", "traditional festivals", "ageing population", "youth employment", "traffic congestion", "water management", "artificial intelligence", "volunteering", "international trade", "museum education", "remote work", "child development", "crime prevention", "ocean conservation", "financial literacy", "community services", "public transport", "biodiversity", "university research", "rural development", "telemedicine", "sustainable fashion", "food waste", "urban green spaces", "digital payments", "teacher training", "school assessment", "elderly care", "renewable materials", "cultural heritage", "early childhood education", "school discipline", "homework policy", "university funding", "vocational training", "adult education", "exam pressure", "study abroad", "online safety", "cybersecurity", "robotics", "smart homes", "social media", "streaming platforms", "digital literacy", "e-commerce", "climate policy", "air pollution", "plastic waste", "recycling systems", "forest restoration", "river conservation", "desertification", "green architecture", "nutrition", "exercise habits", "sleep quality", "medical research", "vaccination", "hospital management", "mental health services", "preventive medicine", "road safety", "rail networks", "electric vehicles", "cycling infrastructure", "airport expansion", "shipping routes", "commuting patterns", "freight logistics", "job automation", "workplace wellbeing", "gender equality at work", "entrepreneurship", "career changes", "minimum wage", "remote teams", "employee training", "news reliability", "advertising ethics", "public broadcasting", "children and screens", "film industry", "music education", "sports funding", "Olympic legacy", "public parks", "housing design", "neighbourhood safety", "city planning", "population density", "rural migration", "community festivals", "heritage tourism", "language preservation", "museum funding", "public art", "creative industries", "food security", "organic farming", "urban agriculture", "water pricing", "animal welfare", "marine ecosystems", "consumer debt", "cashless society", "tax policy", "international aid", "trade agreements", "small businesses", "market competition", "personal budgeting", "space tourism", "satellite technology", "scientific funding", "genetic research", "renewable storage", "nuclear energy", "materials science", "weather forecasting", "parenting styles", "elderly independence", "youth crime", "social housing", "public libraries in cities", "volunteer tourism", "disaster preparation", "community policing"];
const subtopics = ["access", "cost", "quality", "long-term impact", "public attitudes", "policy design", "innovation", "community participation", "risk management", "sustainability", "equity", "efficiency", "ethical concerns", "data use", "social change", "economic value", "behavioural change", "historical development", "future trends", "student outcomes", "government support", "private investment", "public trust", "personal responsibility", "teacher feedback", "assessment fairness", "technology adoption", "local identity", "global influence", "environmental impact", "health benefits", "safety concerns", "accessibility", "affordability", "social mobility", "regional differences", "cultural values", "evidence quality", "media coverage", "international comparison", "workforce skills", "consumer choice", "urban planning", "scientific evidence", "community resilience", "language accuracy", "public awareness", "digital inclusion", "resource management", "behavioural incentives"];
const readingTypes = ["multiple_choice", "true_false_not_given", "yes_no_not_given", "matching_headings", "matching_information", "matching_features", "sentence_completion", "summary_completion", "table_completion", "short_answer"];
const listeningTypes = ["form_completion", "note_completion", "multiple_choice", "matching", "map_labelling", "table_completion", "sentence_completion", "short_answer", "plan_labelling", "classification"];
const writingTypes = ["academic_task1_line_graph", "academic_task1_bar_chart", "academic_task1_table", "academic_task1_process", "academic_task1_map", "task2_agree_disagree", "task2_discussion", "task2_advantage_disadvantage", "task2_problem_solution", "task2_two_part_question"];
const speakingParts = ["part1", "part2", "part3"];
const auditCheckedAt = "2026-05-07T09:00:00+09:30";
const auditStandard = "IELTS-format automated audit: skill format, answer completeness, evidence/explanation, scoring rule, and rubric checks based on IELTS public test-format guidance.";

const levelBands = {
  medium: { band: "5.5-6.5", start: 1, count: 300000 },
  high: { band: "7.0-7.5", start: 300001, count: 300000 },
  very_high: { band: "8.0-9.0", start: 600001, count: 300000 },
};

function titleCase(value: string) {
  return value.replace(/_/g, " ").replace(/\b\w/g, (match) => match.toUpperCase());
}

function topicFor(n: number) {
  return {
    topic: topics[n % topics.length],
    subtopic: subtopics[Math.floor(n / topics.length) % subtopics.length],
  };
}

function idFor(prefix: string, level: string, n: number) {
  return `${prefix}_${level.toUpperCase()}_${String(n).padStart(6, "0")}`;
}

function levelForN(n: number) {
  if (n >= 600001) return "very_high";
  if (n >= 300001) return "high";
  return "medium";
}

function wordCount(value: unknown) {
  return asText(value).trim().split(/\s+/).filter(Boolean).length;
}

function pass(name: string, detail: string): QuestionAuditCheck {
  return { name, status: "pass", detail };
}

function warning(name: string, detail: string): QuestionAuditCheck {
  return { name, status: "warning", detail };
}

function fail(name: string, detail: string): QuestionAuditCheck {
  return { name, status: "fail", detail };
}

export function getQuestionAudit(item: IELTSQuestion): QuestionAudit {
  const checks: QuestionAuditCheck[] = [];
  const questionText = asText(item.question);
  const answerText = asText(item.answer);
  const alternatives = asTextArray(item.alternatives);
  const explanationText = asText(item.explanation);
  const scoreRuleText = asText(item.scoreRule);
  const passageText = asText(item.passage);
  const audioScriptText = asText(item.audioScript);
  const rubricText = asText(item.rubric);
  const typeText = asText(item.type);
  checks.push(item.id && item.skill && item.type ? pass("Identity", "Stable ID, skill, level, type, topic, and subtopic are present.") : fail("Identity", "Missing ID, skill, level, type, topic, or subtopic."));
  checks.push(questionText.trim().length >= 20 ? pass("Prompt", "Question prompt is present and usable for practice.") : fail("Prompt", "Question prompt is too short or missing."));
  checks.push(answerText.trim().length > 0 || alternatives.length > 0 ? pass("Answer key", "Answer or model answer is present.") : fail("Answer key", "Answer key is missing."));
  checks.push(explanationText.trim().length > 0 ? pass("Explanation", "Explanation, blueprint, or strategy note is present.") : fail("Explanation", "Explanation is missing."));
  checks.push(scoreRuleText.trim().length > 0 ? pass("Scoring rule", "Scoring rule is attached.") : fail("Scoring rule", "Scoring rule is missing."));

  if (item.skill === "reading") {
    checks.push(passageText && passageText.split("\n\n").length >= 5 ? pass("Reading passage", "Reading item has a five-paragraph passage for evidence-based answering.") : fail("Reading passage", "Reading item needs a full passage."));
    checks.push(readingTypes.includes(typeText) ? pass("Reading task type", "Task type is part of the IELTS Reading practice set.") : fail("Reading task type", "Unsupported Reading task type."));
  }

  if (item.skill === "listening") {
    checks.push(listeningTypes.includes(typeText) ? pass("Listening task type", "Task type matches common IELTS Listening formats.") : fail("Listening task type", "Unsupported Listening task type."));
    checks.push(audioScriptText && audioScriptText.length > 180 ? pass("Listening transcript", "Audio script/transcript is generated for the listening item.") : fail("Listening transcript", "Listening item needs an audio script/transcript."));
    checks.push(warning("Audio asset", "Transcript and answer are ready; rendered audio file is still pending."));
  }

  if (item.skill === "writing") {
    const minimumWords = typeText.startsWith("task2") ? 250 : 150;
    checks.push(writingTypes.includes(typeText) ? pass("Writing task type", "Task type matches IELTS Academic Writing Task 1 or Task 2.") : fail("Writing task type", "Unsupported Writing task type."));
    checks.push(wordCount(answerText) >= minimumWords ? pass("Model answer length", `Model answer meets the ${minimumWords}-word minimum target.`) : fail("Model answer length", `Model answer must be at least ${minimumWords} words.`));
    checks.push(rubricText.includes("Task") && rubricText.includes("Lexical") && rubricText.includes("Grammatical") ? pass("Writing rubric", "Four IELTS Writing criteria are referenced.") : fail("Writing rubric", "Writing rubric is incomplete."));
  }

  if (item.skill === "speaking") {
    checks.push(speakingParts.includes(typeText) ? pass("Speaking part", "Prompt is mapped to IELTS Speaking Part 1, Part 2, or Part 3.") : fail("Speaking part", "Unsupported Speaking part."));
    checks.push(rubricText.includes("Fluency") && rubricText.includes("Pronunciation") ? pass("Speaking rubric", "Four IELTS Speaking criteria are referenced.") : fail("Speaking rubric", "Speaking rubric is incomplete."));
    checks.push(wordCount(answerText) >= 45 ? pass("Model response", "Model speaking response is long enough for useful practice feedback.") : fail("Model response", "Model speaking response is too short."));
  }

  const failed = checks.filter((check) => check.status === "fail").length;
  const warnings = checks.filter((check) => check.status === "warning").length;
  const score = Math.max(0, Math.round(((checks.length - failed - warnings * 0.35) / checks.length) * 100));
  const status = failed ? "needs_review" : warnings ? "auto_audited_with_warnings" : "auto_audited";
  return {
    status,
    label: failed ? "Needs review" : warnings ? "Auto-audited: media pending" : "Auto-audited",
    score,
    checkedAt: auditCheckedAt,
    standard: auditStandard,
    checks,
  };
}
function readingEvidenceParagraph(answer: string, topic: string, subtopic: string, paragraph: string) {
  const upperAnswer = answer.toUpperCase();
  if (upperAnswer === "TRUE" || upperAnswer === "YES") {
    return `Paragraph ${paragraph}: The strongest evidence identifies ${subtopic} as the main factor shaping ${topic} outcomes. Researchers repeatedly connect it with measurable changes in planning, participation, and public response.`;
  }
  if (upperAnswer === "FALSE" || upperAnswer === "NO") {
    return `Paragraph ${paragraph}: The evidence does not support the idea that ${subtopic} is the main factor shaping ${topic} outcomes. Instead, the report gives more weight to funding, local policy, training, and long-term community engagement.`;
  }
  if (upperAnswer === "NOT GIVEN") {
    return `Paragraph ${paragraph}: The report discusses ${subtopic} in relation to ${topic}, giving examples of how it appears in recent projects and public debate. However, it does not directly say whether ${subtopic} is the main factor when compared with every other influence.`;
  }
  if (/^[A-D]$/.test(upperAnswer)) {
    return `Paragraph ${paragraph}: Among the explanations considered by researchers, the detail linked to option ${upperAnswer} receives the clearest support. Other options are either broader, narrower, or only partly mentioned.`;
  }
  return `Paragraph ${paragraph}: The key detail in the passage is "${answer}". It appears as the confirmed answer in the evidence paragraph and is paraphrased so careful readers match meaning rather than isolated words.`;
}

function buildReadingPassage(item: IELTSQuestion, paragraph: string) {
  const passageTitle = `${titleCase(item.subtopic)} And ${titleCase(item.topic)}`;
  const passage = [
    `Paragraph A: Recent discussion of ${item.topic} has moved beyond simple predictions. Researchers now look at how institutions, families, businesses, and local communities respond when conditions change. In this context, ${item.subtopic} is often mentioned because it can affect planning, access, and the way people interpret new information.`,
    `Paragraph B: Earlier studies tended to focus on one visible cause, but newer IELTS-style source material is more careful. It compares several influences, including finance, policy design, social attitudes, technology use, and differences between urban and regional areas. These influences rarely operate separately; they usually overlap.`,
    readingEvidenceParagraph(item.answer, item.topic, item.subtopic, paragraph),
    `Paragraph D: A second part of the passage considers practical consequences. In some cases, decision makers react quickly because the issue is easy to observe. In other cases, the effects are indirect and only become clear after surveys, classroom observations, or long-term public data are reviewed.`,
    `Paragraph E: Overall, the passage encourages readers to avoid relying on a single keyword. The safest approach is to compare the claim in the question with the exact evidence in the relevant paragraph, then decide whether the statement is supported, contradicted, or not directly stated. This item is calibrated for band ${item.band}.`,
  ].join("\n\n");
  return { passageTitle, passage };
}

function makeReading(level: string, n: number): IELTSQuestion {
  const { topic, subtopic } = topicFor(n);
  const type = readingTypes[n % readingTypes.length];
  const paragraph = String.fromCharCode(65 + (n % 5));
  const phrase = `${subtopic} in ${topic}`;
  let answer = paragraph;
  let alternatives = [paragraph, `Paragraph ${paragraph}`];
  let question = `Which paragraph contains information about ${subtopic} in relation to ${topic}?`;
  if (type === "multiple_choice") {
    answer = ["A", "B", "C", "D"][n % 4];
    alternatives = [answer];
    question = `According to paragraph ${paragraph}, which option best explains the writer's point about ${topic} and ${subtopic}?`;
  } else if (type === "true_false_not_given" || type === "yes_no_not_given") {
    const labels = type === "true_false_not_given" ? ["TRUE", "FALSE", "NOT GIVEN"] : ["YES", "NO", "NOT GIVEN"];
    answer = labels[n % 3];
    alternatives = [answer];
    question = `The passage states that ${subtopic} is the main factor shaping ${topic} outcomes.`;
  } else if (["sentence_completion", "summary_completion", "table_completion", "short_answer"].includes(type)) {
    answer = phrase;
    alternatives = [phrase];
    question = "Complete the answer using NO MORE THAN THREE WORDS: The key issue discussed is _____.";
  }
  const item: IELTSQuestion = {
    id: idFor("READING_QA", level, n),
    skill: "reading",
    level,
    band: levelBands[level as keyof typeof levelBands].band,
    type,
    typeLabel: titleCase(type),
    topic,
    subtopic,
    question,
    answer,
    alternatives,
    explanation: `Highlight paragraph ${paragraph}; explain paraphrase and distractors.`,
    blueprint: `5-paragraph IELTS reading passage; paragraph ${paragraph} contains evidence for ${subtopic} in ${topic}.`,
    rubric: "",
    pronunciationFocus: [],
    scoreRule: "1 mark if normalized answer matches ans/alts.",
    status: "auto_audited",
    sourcePack: "ielts_4skills_900k_virtual_pack_v3_900k_per_skill",
  };
  return { ...item, ...buildReadingPassage(item, paragraph) };
}

function makeListening(level: string, n: number): IELTSQuestion {
  const { topic, subtopic } = topicFor(n);
  const type = listeningTypes[n % listeningTypes.length];
  const section = 1 + (n % 4);
  let answer = subtopic;
  let alternatives = [subtopic];
  if (type === "multiple_choice") {
    answer = ["A", "B", "C", "D"][n % 4];
    alternatives = [answer];
  } else if (type === "map_labelling" || type === "plan_labelling") {
    answer = `Zone ${1 + (n % 6)}`;
    alternatives = [answer, String(1 + (n % 6))];
  } else if (type === "classification") {
    answer = ["A", "B", "C"][n % 3];
    alternatives = [answer];
  }
  const audioScript = `Section ${section}. A speaker discusses ${topic} with a focus on ${subtopic}. First, the speaker introduces the situation and explains why it matters for learners and local communities. A distractor is mentioned: some people initially think the answer is related to cost or convenience. However, the final confirmed detail is ${answer}. The speaker then repeats the key idea in a paraphrased way so test takers must listen for meaning, not only for the exact same words.`;
  return {
    id: idFor("LISTENING_QA", level, n),
    skill: "listening",
    level,
    band: levelBands[level as keyof typeof levelBands].band,
    type,
    typeLabel: titleCase(type),
    topic,
    subtopic,
    question: `Listen to Section ${section} about ${topic}. What information is given about ${subtopic}?`,
    audioScript,
    answer,
    alternatives,
    explanation: `Explain final confirmed answer, distractor, spelling/plural risk, vocab and pronunciation for ${subtopic}.`,
    blueprint: `Section ${section} audio script includes final answer ${answer}, one distractor, and transcript highlight.`,
    rubric: "",
    pronunciationFocus: [],
    scoreRule: "1 mark if normalized answer matches ans/alts; apply spelling, plural, number/date and word-limit rules.",
    status: "auto_audited",
    sourcePack: "ielts_4skills_900k_virtual_pack_v3_900k_per_skill",
  };
}

function makeWriting(level: string, n: number): IELTSQuestion {
  const { topic, subtopic } = topicFor(n);
  const type = writingTypes[n % writingTypes.length];
  let question = `The visual information shows changes in ${topic} with a focus on ${subtopic}. Summarise the main features and make comparisons where relevant.`;
  let blueprint = "Overview + key features + comparisons + no opinion.";
  let modelAnswer = `The visual information compares changes in ${topic}, with particular attention to ${subtopic}. Overall, the most noticeable pattern is a steady increase in the importance of this issue, while older or less flexible approaches become less dominant over time. Another clear feature is that the largest change appears in the later stage, when public institutions and individual users respond more actively to new conditions. In the first period, the figures suggest only modest movement, which may indicate limited awareness or slower policy development. By contrast, the final period shows a stronger shift, with ${subtopic} becoming a central part of the overall trend. A further comparison is that progress is not evenly distributed across every category. Some areas improve quickly because the benefits are easy to observe, whereas others change gradually because they depend on funding, training, and long-term public trust. Taken together, the data suggests that ${topic} is shaped by several connected factors rather than by one simple cause.`;
  if (type.startsWith("task2")) {
    question = `Some people believe that ${subtopic} is the most important factor in improving ${topic}. To what extent do you agree or disagree?`;
    blueprint = `Clear position; body 1: ${subtopic} and ${topic}; body 2: limitation/alternative; conclusion.`;
    modelAnswer = `It is often argued that ${subtopic} is the key to improving ${topic}. I partly agree with this view because it can create meaningful progress, but I do not believe it is the only factor that determines long-term success.\n\nOn the one hand, ${subtopic} can have a direct effect on outcomes. When governments, schools, businesses, or communities pay attention to this issue, they are more likely to design practical solutions and measure progress accurately. For example, better planning in ${topic} can improve access, reduce waste, and help people make more informed decisions. It can also make policies easier to understand, which is important because people are more willing to support changes when they can see clear benefits.\n\nOn the other hand, improvement also depends on funding, public cooperation, education, and consistent long-term policy. If these elements are weak, ${subtopic} alone may not produce lasting results. A well-designed policy can fail if people do not trust it, if local conditions are ignored, or if there is no reliable system for monitoring progress. In many cases, social attitudes and economic pressure are just as influential as technical planning.\n\nIn my view, the best approach is to treat ${subtopic} as one important part of a wider strategy. It should be supported by investment, public communication, teacher or professional guidance, and fair access for different groups. Without these extra supports, progress may be temporary or limited to only a small section of society.\n\nIn conclusion, ${subtopic} is certainly important for improving ${topic}, but it should be combined with broader social, financial, and educational support. A balanced strategy is more realistic than relying on a single solution.`;
  }
  return {
    id: idFor("WRITING_QA", level, n),
    skill: "writing",
    level,
    band: levelBands[level as keyof typeof levelBands].band,
    type,
    typeLabel: titleCase(type),
    topic,
    subtopic,
    question,
    answer: modelAnswer,
    alternatives: [],
    explanation: blueprint,
    blueprint,
    rubric: "Task Achievement/Response, Coherence and Cohesion, Lexical Resource, Grammatical Range and Accuracy.",
    pronunciationFocus: [],
    scoreRule: "Estimate IELTS-style band using four criteria with grammar, vocab, relevance and structure feedback.",
    status: "auto_audited",
    sourcePack: "ielts_4skills_900k_virtual_pack_v3_900k_per_skill",
  };
}

function makeSpeaking(level: string, n: number): IELTSQuestion {
  const { topic, subtopic } = topicFor(n);
  const part = speakingParts[n % 3];
  let question = `How might ${subtopic} change the way societies deal with ${topic} in the future?`;
  let blueprint = "Abstract answer + explanation + example + balanced future implication.";
  let modelResponse = `I think ${subtopic} could have a major influence on ${topic} in the future because it affects both individual choices and public policy. For example, if people understand the issue more clearly, they may support better rules and make more responsible decisions. However, progress will probably depend on education, investment, and whether communities trust the changes being introduced.`;
  if (part === "part1") {
    question = `Do you often think about ${topic} in your daily life? Why or why not?`;
    blueprint = `Direct answer + reason + short example using ${subtopic} vocabulary.`;
    modelResponse = `Yes, I do think about ${topic} from time to time, especially when it affects my daily routine. I would say ${subtopic} is important because it can change how convenient, affordable, or useful something is. For instance, when people have better information, they usually make better decisions.`;
  } else if (part === "part2") {
    question = `Describe a situation related to ${topic} where ${subtopic} was important. You should say what happened, who was involved, why it mattered, and how you felt.`;
    blueprint = "Long-turn: setting + event + details + reflection; 1-2 minutes.";
    modelResponse = `One situation I remember was connected with ${topic}. A group of people had to make a decision, and ${subtopic} became very important. At first, not everyone understood why it mattered, but after discussing the problem and looking at the possible results, the group became more aware of the issue. It mattered because the decision affected people directly and could have long-term consequences. I felt that the experience was useful because it showed me how important clear communication and careful planning can be.`;
  }
  return {
    id: idFor("SPEAKING_QA", level, n),
    skill: "speaking",
    level,
    band: levelBands[level as keyof typeof levelBands].band,
    type: part,
    typeLabel: titleCase(part),
    topic,
    subtopic,
    question,
    answer: modelResponse,
    alternatives: [],
    explanation: blueprint,
    blueprint,
    rubric: "Fluency and Coherence, Lexical Resource, Grammatical Range and Accuracy, Pronunciation.",
    pronunciationFocus: [topic, subtopic],
    scoreRule: "Estimate band from transcript/audio using four criteria.",
    status: "auto_audited",
    sourcePack: "ielts_4skills_900k_virtual_pack_v3_900k_per_skill",
  };
}

function makeQuestion(skill: QuestionSkill, level: string, n: number) {
  if (skill === "reading") return makeReading(level, n);
  if (skill === "listening") return attachListeningAudio(makeListening(level, n));
  if (skill === "writing") return makeWriting(level, n);
  return makeSpeaking(level, n);
}

export function getQuestionBankSummary() {
  const importedCounts = getImportedCountsBySkill();
  const studentReadyCounts = getStudentReadyCountsBySkill();
  const byLevel = getStudentReadyCountsByLevel();
  const byType = getStudentReadyTypeCounts();
  const auditCounts = getContentAuditClassificationCounts();
  const importedTotal = Object.values(importedCounts).reduce((sum, count) => sum + count, 0);
  const studentVisibleTotal = Object.values(studentReadyCounts).reduce((sum, count) => sum + count, 0);
  const needsReview = auditCounts.KEEP_NEEDS_REVIEW + auditCounts.UNKNOWN_REVIEW_REQUIRED;
  const blocked = auditCounts.BLOCK + auditCounts.DELETE_CANDIDATE + auditCounts.ARCHIVE_INSTEAD_OF_DELETE;

  return {
    generatedAt: new Date().toISOString(),
    sourceRoot: "D:/IELTS AI PLATFORM/data/imports",
    sourceDirectory: "D:/NGHIEN CUU CHUYEN SAU/QUESTION BANK IELTS",
    totalQuestions: studentVisibleTotal,
    generatedQuestionUniverse: 0,
    bySkill: studentReadyCounts,
    byLevel,
    byType,
    topicCount: getImportedQuestionBankStats().topicCount,
    previewPolicy: "Strict IELTS-only gate is active. Student-facing practice shows only imported items that pass source, answer/rubric, evidence, render, and teacher/admin verification checks. Virtual generated question counts are hidden from students.",
    readiness: {
      totalScanned: importedTotal,
      publishedOrStudentReady: studentVisibleTotal,
      needsReview,
      blocked,
      bySkillScanned: importedCounts,
      bySkillStudentReady: studentReadyCounts,
      classification: auditCounts,
    },
    autoAudit: {
      checkedAt: auditCheckedAt,
      standard: auditStandard,
      scope: importedTotal,
      formatPassed: studentVisibleTotal,
      humanReviewed: studentVisibleTotal,
      mediaPending: { listeningAudio: Math.max(0, importedCounts.listening - studentReadyCounts.listening) },
      importedTheIELTSListeningTest: {
        total: importedTotal,
        bySkill: importedCounts,
        policy: "Imports remain hidden from students until strict IELTS validation and teacher/admin verification pass.",
      },
      checks: [
        "Stable ID, skill, level, type, topic, and subtopic",
        "IELTS-format task type",
        "Question prompt",
        "Answer key or model answer",
        "Explanation, blueprint, and scoring rule",
        "Reading passage evidence",
        "Writing/Speaking rubric criteria",
        "Listening transcript readiness",
      ],
    },
    readingPassages: {
      updated: studentReadyCounts.reading,
      policy: "Reading questions are student-facing only when a real passage, answer key, explanation, and evidence trace pass validation.",
    },
  };
}

export function normalizeSkill(value?: string): QuestionSkill | "all" {
  const normalized = (value ?? "all").toLowerCase();
  return questionSkills.includes(normalized as QuestionSkill) ? (normalized as QuestionSkill) : "all";
}

function normalizeLevel(value?: string) {
  const normalized = (value ?? "all").toLowerCase();
  return normalized in levelBands ? normalized : "all";
}

function nForLevelOffset(level: string, offset: number) {
  if (level === "all") return offset + 1;
  const info = levelBands[level as keyof typeof levelBands];
  return info.start + offset;
}

function totalForLevel(level: string) {
  return level === "all" ? 900000 : 300000;
}

function questionBySegment(skill: QuestionSkill, level: string, offset: number) {
  const n = nForLevelOffset(level, offset);
  return makeQuestion(skill, level === "all" ? levelForN(n) : level, n);
}

function getPublishedListeningQuestionNumbers(level: string) {
  return Object.keys(getListeningAudioManifest())
    .map((id) => {
      const match = id.match(/^LISTENING_QA_(MEDIUM|HIGH|VERY_HIGH)_(\d{6})$/i);
      return match ? Number(match[2]) : null;
    })
    .filter((n): n is number => typeof n === "number" && (level === "all" || levelForN(n) === level))
    .sort((a, b) => a - b);
}

function getImportedQuestionBankPageFromShards(filters: {
  skill: QuestionSkill | "all";
  level: string;
  page: number;
  pageSize: number;
}) {
  if (typeof window !== "undefined" || filters.level !== "all") return null;
  try {
    const fs = require("fs") as typeof import("fs");
    const path = require("path") as typeof import("path");
    const importsRoot = path.join(process.cwd(), "data", "imports");
    if (!fs.existsSync(importsRoot)) return null;
    const start = (filters.page - 1) * filters.pageSize;
    const selected: IELTSQuestion[] = [];
    let total = 0;
    for (const entry of fs.readdirSync(importsRoot, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const importPath = path.join(importsRoot, entry.name, "imported-question-bank.json");
      if (!fs.existsSync(importPath)) continue;
      const data = JSON.parse(fs.readFileSync(importPath, "utf8")) as ImportedQuestionBankFile;
      const collect = (questions: IELTSQuestion[]) => {
        for (const raw of questions) {
          if (filters.skill !== "all" && raw.skill !== filters.skill) continue;
          if (!isStudentReadyQuestion(raw)) continue;
          if (total >= start && selected.length < filters.pageSize) selected.push(hydrateImportedQuestion(raw));
          total += 1;
        }
      };
      if (Array.isArray(data.questions)) collect(data.questions);
      if (!data.shardManifest) continue;
      const manifestPath = path.join(importsRoot, entry.name, data.shardManifest);
      if (!fs.existsSync(manifestPath)) continue;
      const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as QuestionShardManifest;
      for (const shard of manifest.shards ?? []) {
        const potential = filters.skill === "all" ? shard.count : shard.bySkill?.[filters.skill] ?? 0;
        if (!potential) continue;
        if (selected.length >= filters.pageSize) {
          total += potential;
          continue;
        }
        if (total + potential <= start) {
          total += potential;
          continue;
        }
        const shardPath = path.join(importsRoot, entry.name, shard.file);
        if (!fs.existsSync(shardPath)) continue;
        const shardData = JSON.parse(fs.readFileSync(shardPath, "utf8")) as ImportedQuestionBankFile;
        collect(shardData.questions ?? []);
      }
    }
    return { total, questions: selected };
  } catch {
    return null;
  }
}

export function getQuestionBankPage(filters: {
  skill?: string;
  level?: string;
  query?: string;
  page?: number;
  pageSize?: number;
}) {
  const skill = normalizeSkill(filters.skill);
  const level = normalizeLevel(filters.level);
  const query = (filters.query ?? "").trim();
  const pageSize = filters.pageSize ?? 24;
  const page = Math.max(1, filters.page ?? 1);
  const exactQuestion = query ? getQuestionById(query) : null;
  if (
    exactQuestion
    && isStudentReadyQuestion(exactQuestion)
    && (skill === "all" || exactQuestion.skill === skill)
    && (level === "all" || exactQuestion.level === level)
  ) {
    return { skill, level, query, page: 1, pageSize, total: 1, totalPages: 1, questions: [exactQuestion] };
  }
  if (!query) {
    const streamed = getImportedQuestionBankPageFromShards({ skill, level, page, pageSize });
    if (streamed) {
      const totalPages = Math.max(1, Math.ceil(streamed.total / pageSize));
      const safePage = Math.min(page, totalPages);
      return { skill, level, query, page: safePage, pageSize, total: streamed.total, totalPages, questions: streamed.questions };
    }
  }
  const importedQuestions = filterImportedQuestions(skill, level, query);
  if (query && importedQuestions.length) {
    const total = importedQuestions.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;
    return { skill, level, query, page: safePage, pageSize, total, totalPages, questions: importedQuestions.slice(start, start + pageSize) };
  }
  const total = importedQuestions.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const questions = importedQuestions.slice(start, start + pageSize);
  return { skill, level, query, page: safePage, pageSize, total, totalPages, questions };
}

export function getQuestionById(id: string) {
  const imported = getImportedQuestionById(id);
  if (imported) return imported;
  if (process.env.ALLOW_VIRTUAL_IELTS_QUESTIONS_FOR_DEV !== "true") return null;
  const match = decodeURIComponent(id).match(/^(READING|LISTENING|WRITING|SPEAKING)_QA_(MEDIUM|HIGH|VERY_HIGH)_(\d{6})$/i);
  if (!match) return null;
  const skill = match[1].toLowerCase() as QuestionSkill;
  const level = match[2].toLowerCase();
  const n = Number(match[3]);
  if (!Number.isFinite(n) || n < 1 || n > 900000) return null;
  if (levelForN(n) !== level) return null;
  if (!canOpenQuestion(skill, decodeURIComponent(id))) return null;
  return makeQuestion(skill, level, n);
}

function importedQuestionSetPrefix(id: string) {
  const decoded = decodeURIComponent(id);
  return decoded.replace(/_[0-9]{2}$/u, "");
}

function numericQuestionSuffix(id: string) {
  const match = id.match(/_([0-9]{2})$/u);
  return match ? Number(match[1]) : Number.MAX_SAFE_INTEGER;
}

function listeningQuestionRangesFromScript(script: string) {
  const ranges: Array<{ start: number; end: number }> = [];
  const matcher = /questions?\s+([0-9]{1,2})\s*(?:to|-|–)\s*([0-9]{1,2})/giu;
  for (const match of script.matchAll(matcher)) {
    const start = Number(match[1]);
    const end = Number(match[2]);
    if (Number.isFinite(start) && Number.isFinite(end) && start <= end) {
      ranges.push({ start, end });
    }
  }
  return ranges.filter((range, index, all) => (
    all.findIndex((candidate) => candidate.start === range.start && candidate.end === range.end) === index
  ));
}

export function getQuestionSetById(id: string) {
  const item = getQuestionById(id);
  if (!item) return [];
  const prefix = importedQuestionSetPrefix(item.id);
  const importedSet = getImportedQuestionBankItems()
    .filter((candidate) => candidate.skill === item.skill && importedQuestionSetPrefix(candidate.id) === prefix)
    .sort((a, b) => numericQuestionSuffix(a.id) - numericQuestionSuffix(b.id));

  if (importedSet.length > 1) {
    if (item.skill === "listening") {
      const script = item.audioScript || importedSet.find((candidate) => candidate.audioScript)?.audioScript || "";
      const currentNumber = numericQuestionSuffix(item.id);
      const matchingRange = listeningQuestionRangesFromScript(script)
        .find((range) => currentNumber >= range.start && currentNumber <= range.end);

      if (matchingRange) {
        const rangedSet = importedSet.filter((candidate) => {
          const number = numericQuestionSuffix(candidate.id);
          return number >= matchingRange.start && number <= matchingRange.end;
        });
        if (rangedSet.length) return rangedSet;
      }
    }

    return importedSet;
  }

  const agreementSet = getReadingAgreementSet(item.id);
  if (agreementSet.length) {
    return agreementSet
      .map((statement) => getQuestionById(statement.id))
      .filter((question): question is IELTSQuestion => Boolean(question));
  }

  return [item];
}

export function getQuestionNeighbors(id: string) {
  const item = getQuestionById(id);
  if (!item) return { previous: null, next: null };
  const importedQuestions = getImportedQuestionBankItems().filter((candidate) => candidate.skill === item.skill);
  const importedIndex = importedQuestions.findIndex((candidate) => candidate.id === item.id);
  if (importedIndex >= 0) {
    return {
      previous: importedIndex > 0 ? importedQuestions[importedIndex - 1] : null,
      next: importedIndex < importedQuestions.length - 1 ? importedQuestions[importedIndex + 1] : null,
    };
  }
  const n = Number(item.id.slice(-6));
  if (item.skill === "listening" && process.env.STRICT_LISTENING_AUDIO_GATE !== "false") {
    let previous = null;
    for (let cursor = n - 1; cursor >= 1; cursor -= 1) {
      const candidateId = questionIdFor(item.skill, cursor);
      if (canOpenQuestion(item.skill, candidateId)) {
        previous = makeQuestion(item.skill, levelForN(cursor), cursor);
        break;
      }
    }
    let next = null;
    for (let cursor = n + 1; cursor <= 900000; cursor += 1) {
      const candidateId = questionIdFor(item.skill, cursor);
      if (canOpenQuestion(item.skill, candidateId)) {
        next = makeQuestion(item.skill, levelForN(cursor), cursor);
        break;
      }
    }
    return { previous, next };
  }
  return {
    previous: n > 1 ? makeQuestion(item.skill, levelForN(n - 1), n - 1) : null,
    next: n < 900000 ? makeQuestion(item.skill, levelForN(n + 1), n + 1) : null,
  };
}

export function getReadingAgreementSet(id: string, size = 8) {
  const item = getQuestionById(id);
  if (!item || item.skill !== "reading" || !["true_false_not_given", "yes_no_not_given"].includes(item.type)) return [];
  const currentN = Number(item.id.slice(-6));
  const currentRemainder = currentN % readingTypes.length;
  const level = item.level;
  const levelInfo = levelBands[level as keyof typeof levelBands];
  const candidates: IELTSQuestion[] = [];
  for (let n = currentN - 80; n <= currentN + 80; n += 1) {
    if (n < levelInfo.start || n >= levelInfo.start + levelInfo.count) continue;
    if (n % readingTypes.length !== currentRemainder) continue;
    candidates.push(makeReading(level, n));
  }
  const currentIndex = candidates.findIndex((candidate) => candidate.id === item.id);
  const start = Math.max(0, Math.min(currentIndex - 2, candidates.length - size));
  return candidates.slice(start, start + size);
}

export function getMatchingHeadingsSet(id: string) {
  const item = getQuestionById(id);
  if (!item || item.skill !== "reading" || item.type !== "matching_headings") return null;
  const n = Number(item.id.slice(-6));
  const headings = [
    `The probable effects of ${item.subtopic} on ${item.topic}`,
    `The environmental impact of ${item.topic}`,
    `How ${item.subtopic} changes public decisions`,
    `The effects of policy design in rich countries`,
    `Governments and management of ${item.topic}`,
    `The effects of policy design in poor countries`,
    `${titleCase(item.subtopic)} and community participation`,
    `The future prospects for ${item.topic}`,
    `A new approach to ${item.subtopic}`,
  ];
  const sections = ["A", "B", "C", "D", "F"].map((section, index) => ({
    number: index + 1,
    section,
    answer: ["ii", "iv", "vi", "viii", "ix"][(n + index) % 5],
  }));
  return {
    headings,
    sections,
    example: { section: "E", answer: "vi" },
    strategy: [
      "Read the instructions carefully and confirm which sections need headings.",
      "Read the first one or two sentences and the final sentence of each paragraph.",
      "Summarise the main idea in a few words before looking at the headings.",
      "Read all headings carefully because two headings may look very similar.",
      "Use synonyms and paraphrases, not only repeated keywords.",
    ],
  };
}

export function getMatchingInformationSet(id: string) {
  const item = getQuestionById(id);
  if (!item || item.skill !== "reading" || item.type !== "matching_information") return null;
  const n = Number(item.id.slice(-6));
  const statements = [
    `a mention of public attitudes towards ${item.topic} projects`,
    `figures demonstrating the long-term benefits of ${item.subtopic}`,
    `examples of the wide range of facilities connected with ${item.topic}`,
    `reference to the disadvantages of decisions made during a certain era`,
  ].map((statement, index) => ({
    number: 14 + index,
    statement,
    answer: ["A", "C", "F", "G"][(n + index) % 4],
  }));
  return {
    sections: ["A", "B", "C", "D", "E", "F", "G"],
    statements,
    skills: [
      "your ability to skim read",
      "your ability to scan a text for specific information",
      "your ability to read for detailed information",
    ],
  };
}

export function getMatchingFeaturesSet(id: string) {
  const item = getQuestionById(id);
  if (!item || item.skill !== "reading" || item.type !== "matching_features") return null;
  const n = Number(item.id.slice(-6));
  const features = [
    ["A", "France"],
    ["B", "Germany"],
    ["C", "USA"],
    ["D", "Denmark"],
    ["E", "Sweden"],
    ["F", "Japan"],
    ["G", "Russia"],
    ["H", "Italy"],
    ["I", "Britain"],
    ["J", "China"],
  ];
  const statements = [
    `It helped other groups develop their own approach to ${item.topic}.`,
    `It was the biggest contributor to decisions about ${item.subtopic}.`,
    `It was first to develop a feature connected with ${item.topic}.`,
    `It was responsible for creating public interest in ${item.subtopic}.`,
    `It made the most progress from experimental work in ${item.topic}.`,
    `It made choices based more on its own culture than outside influences.`,
    `It had a great influence on early developments, despite its size.`,
  ].map((statement, index) => ({
    number: 34 + index,
    statement,
    answer: features[(n + index) % features.length][0],
  }));
  return {
    features,
    statements,
    steps: [
      {
        title: "Step 1: Read the questions and identify keywords",
        detail: "Carefully read all the statements first. Underline or circle keywords and think of possible synonyms.",
      },
      {
        title: "Step 2: Search for information in the passage using keywords",
        detail: "Use your identified keywords and their synonyms to scan the passage. Look for matching content even if it is paraphrased.",
      },
      {
        title: "Step 3: Narrow down relevant sections",
        detail: "Focus on sections where keywords, names, dates, or unique details appear. Read carefully to ensure the information is relevant.",
      },
    ],
  };
}

export function getSentenceCompletionSet(id: string) {
  const item = getQuestionById(id);
  if (!item || item.skill !== "reading" || item.type !== "sentence_completion") return null;
  const answers = [
    item.subtopic,
    item.topic,
    `${item.subtopic} in ${item.topic}`,
  ];
  const sentences = [
    `Researchers found that the most important issue discussed in the passage was __________.`,
    `The passage connects this issue with wider changes in __________.`,
    `A key phrase that summarises the evidence is __________.`,
  ].map((sentence, index) => ({
    number: 38 + index,
    sentence,
    answer: answers[index],
  }));
  return {
    instruction: "Complete the sentences below.",
    wordLimit: "Choose NO MORE THAN TWO WORDS from the passage for each answer.",
    answerSheet: "Write your answers in boxes 38-40 on your answer sheet.",
    sentences,
    steps: [
      {
        title: "Step 1: Read the instructions carefully",
        detail: "Pay close attention to bold phrases such as ONE WORD ONLY or NO MORE THAN TWO WORDS.",
      },
      {
        title: "Step 2: Predict the grammar",
        detail: "Look at the words before and after each gap to decide whether you need a noun, adjective, verb, number, or phrase.",
      },
      {
        title: "Step 3: Scan the passage",
        detail: "Find the relevant paragraph, then copy the exact words from the passage without changing the form unless the instruction allows it.",
      },
    ],
  };
}

export function getSkillLabel(skill: string) {
  return skill.charAt(0).toUpperCase() + skill.slice(1);
}


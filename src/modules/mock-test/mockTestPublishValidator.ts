import { prisma } from "@/lib/prisma";
import { audioReadinessFromSection } from "@/modules/listening/listeningAudioQa";
import { buildAnswerKey } from "@/modules/question-bank/answerKeySystem";
import { getQuestionById } from "@/modules/question-bank/ieltsQuestionBank";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export type MockPublishModuleStatus = {
  listening: { questionCount: number; audioApproved: boolean; audioUrlReady: boolean; answerKeysReady: boolean };
  reading: { questionCount: number; answerKeysReady: boolean };
  writing: { taskCount: number; promptsReady: boolean };
  speaking: { parts: string[]; promptsReady: boolean };
};

export type MockPublishShape = {
  id: string;
  title: string;
  status?: string;
  sections: Array<{ skill: "listening" | "reading" | "writing" | "speaking"; questionCount: number; audioApproved?: boolean; audioUrl?: string | null; answerKeysReady?: boolean; promptsReady?: boolean; parts?: string[] }>;
};

export type MockPublishValidationResult = { canPublish: boolean; missing: string[]; warnings: string[]; moduleStatus: MockPublishModuleStatus };
export type MockStagedValidationResult = {
  structurallyComplete: boolean;
  stagedReady: boolean;
  strictAcademicReady: boolean;
  learnerVisibleAllowed: boolean;
  publishAllowed: boolean;
  blockers: string[];
  warnings: string[];
  strictResult: MockPublishValidationResult;
  moduleStatus: MockPublishModuleStatus & {
    readingSectionCount: number;
    listeningSectionCount: number;
    readingStructure: string | null;
    needsReadingHumanReview: boolean;
    pendingTts: boolean;
  };
};
const requiredSpeakingParts = ["part1", "part2", "part3"];
function normalisePart(value: string) { return value.toLowerCase().replace(/\s+/gu, ""); }

let qaBlocklistCache: Record<string, unknown> | null | undefined;

function getQaBlocklist() {
  if (qaBlocklistCache !== undefined) return qaBlocklistCache;
  const blocklistPath = join(process.cwd(), "reports", "ielts-content-qa", "learner-ready-blocklist.json");
  if (!existsSync(blocklistPath)) {
    qaBlocklistCache = null;
    return qaBlocklistCache;
  }
  try {
    const parsed = JSON.parse(readFileSync(blocklistPath, "utf8"));
    qaBlocklistCache = parsed?.blocklist && typeof parsed.blocklist === "object" ? parsed.blocklist : null;
  } catch {
    qaBlocklistCache = null;
  }
  return qaBlocklistCache;
}

function parseJson(value: string | null | undefined): Record<string, unknown> {
  if (!value) return {};
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {};
  } catch {
    return {};
  }
}

function booleanSetting(settings: Record<string, unknown>, keys: string[]) {
  return keys.some((key) => settings[key] === true || settings[key] === "true" || settings[key] === "approved");
}

function partsFromSettings(settings: Record<string, unknown>, title: string) {
  const raw = settings.parts || settings.ieltsParts || settings.part || settings.ieltsPart;
  const values = Array.isArray(raw) ? raw : typeof raw === "string" ? raw.split(/[;,|]/u) : [];
  const fromTitle = ["part 1", "part1", "part 2", "part2", "part 3", "part3"].filter((part) => title.toLowerCase().includes(part));
  return [...values.map(String), ...fromTitle];
}

function questionHasObjectiveAnswer(questionId: string) {
  const question = getQuestionById(questionId);
  if (!question) return false;
  try {
    const key = buildAnswerKey(question);
    return Array.isArray(key.accepted_answers) ? key.accepted_answers.length > 0 : Boolean(key.correct_answer);
  } catch {
    return false;
  }
}

function questionHasPrompt(questionId: string) {
  const question = getQuestionById(questionId);
  return Boolean(question?.question?.trim());
}

function questionBlockedByQa(questionId: string) {
  const blocklist = getQaBlocklist();
  return Boolean(blocklist && Object.prototype.hasOwnProperty.call(blocklist, questionId));
}

export function validateMockTestShapeForPublish(test: MockPublishShape): MockPublishValidationResult {
  const listeningSections = test.sections.filter((section) => section.skill === "listening");
  const readingSections = test.sections.filter((section) => section.skill === "reading");
  const writingSections = test.sections.filter((section) => section.skill === "writing");
  const speakingSections = test.sections.filter((section) => section.skill === "speaking");
  const listeningQuestionCount = listeningSections.reduce((sum, section) => sum + section.questionCount, 0);
  const readingQuestionCount = readingSections.reduce((sum, section) => sum + section.questionCount, 0);
  const writingTaskCount = writingSections.reduce((sum, section) => sum + section.questionCount, 0);
  const speakingParts = Array.from(new Set(speakingSections.flatMap((section) => section.parts || []).map(normalisePart)));
  const moduleStatus: MockPublishModuleStatus = {
    listening: {
      questionCount: listeningQuestionCount,
      audioApproved: listeningSections.length > 0 && listeningSections.every((section) => section.audioApproved === true),
      audioUrlReady: listeningSections.length > 0 && listeningSections.every((section) => Boolean(section.audioUrl)),
      answerKeysReady: listeningSections.length > 0 && listeningSections.every((section) => section.answerKeysReady === true),
    },
    reading: { questionCount: readingQuestionCount, answerKeysReady: readingSections.length > 0 && readingSections.every((section) => section.answerKeysReady === true) },
    writing: { taskCount: writingTaskCount, promptsReady: writingSections.length > 0 && writingSections.every((section) => section.promptsReady === true) },
    speaking: { parts: speakingParts, promptsReady: speakingSections.length > 0 && speakingSections.every((section) => section.promptsReady === true) },
  };
  const missing: string[] = [];
  const warnings: string[] = [];
  if (moduleStatus.listening.questionCount !== 40) missing.push("Listening must contain exactly 40 questions.");
  if (!moduleStatus.listening.audioApproved) missing.push("Listening audio must be approved before learner publication.");
  if (!moduleStatus.listening.audioUrlReady) missing.push("Listening audio URL must exist before learner publication.");
  if (!moduleStatus.listening.answerKeysReady) missing.push("Listening answer keys must be ready.");
  if (moduleStatus.reading.questionCount !== 40) missing.push("Reading must contain exactly 40 questions.");
  if (!moduleStatus.reading.answerKeysReady) missing.push("Reading answer keys must be ready.");
  if (moduleStatus.writing.taskCount !== 2) missing.push("Writing must contain exactly 2 tasks.");
  if (!moduleStatus.writing.promptsReady) missing.push("Writing prompts must be ready.");
  for (const part of requiredSpeakingParts) if (!moduleStatus.speaking.parts.includes(part)) missing.push(`Speaking must include ${part.toUpperCase()}.`);
  if (!moduleStatus.speaking.promptsReady) missing.push("Speaking prompts must be ready.");
  if (test.status === "published" && missing.length) warnings.push("Published status is unsafe until all module requirements pass.");
  return { canPublish: missing.length === 0, missing, warnings, moduleStatus };
}

export async function validateMockTestForPublish(mockTestId: string): Promise<MockPublishValidationResult> {
  const mockTest = await prisma.prodMockTest.findUnique({ where: { id: mockTestId } });
  if (!mockTest) return validateMockTestShapeForPublish({ id: mockTestId, title: "Missing mock test", sections: [] });
  const [sections, links] = await Promise.all([
    prisma.prodMockTestSection.findMany({ where: { mockTestId }, orderBy: { sortOrder: "asc" } }),
    prisma.prodMockTestQuestion.findMany({ where: { mockTestId }, orderBy: { sortOrder: "asc" } }),
  ]);
  const linksBySection = new Map<string, string[]>();
  for (const link of links) {
    const current = linksBySection.get(link.sectionId) || [];
    current.push(link.questionId);
    linksBySection.set(link.sectionId, current);
  }
  const shapedSections = sections
    .map((section) => {
      if (!["listening", "reading", "writing", "speaking"].includes(section.skill)) return null;
      const questionIds = linksBySection.get(section.id) || [];
      const settings = parseJson(section.settingsJson);
      const audioReadiness = section.skill === "listening" ? audioReadinessFromSection(section) : null;
      const objectiveKeysReady = questionIds.length > 0 && questionIds.every(questionHasObjectiveAnswer);
      const promptsReady = questionIds.length > 0 && questionIds.every(questionHasPrompt);
      return {
        skill: section.skill as "listening" | "reading" | "writing" | "speaking",
        questionCount: questionIds.length,
        audioApproved: section.skill === "listening" ? audioReadiness?.audioStatus === "approved" || booleanSetting(settings, ["audioApproved", "listeningAudioApproved"]) : undefined,
        audioUrl: section.skill === "listening" ? audioReadiness?.audioUrl : undefined,
        answerKeysReady: ["listening", "reading"].includes(section.skill) ? objectiveKeysReady : undefined,
        promptsReady: ["writing", "speaking"].includes(section.skill) ? promptsReady || booleanSetting(settings, ["promptsReady", "promptReady"]) : undefined,
        parts: section.skill === "speaking" ? partsFromSettings(settings, section.title) : undefined,
      };
    })
    .filter((section): section is NonNullable<typeof section> => Boolean(section));
  const qaBlockedQuestionIds = links.filter((link) => questionBlockedByQa(link.questionId)).map((link) => link.questionId);
  const result = validateMockTestShapeForPublish({ id: mockTest.id, title: mockTest.title, status: mockTest.status, sections: shapedSections });
  if (qaBlockedQuestionIds.length) {
    result.missing.push(`Content QA blocks ${qaBlockedQuestionIds.length} linked question(s) from learner publication.`);
    result.warnings.push("Run npm run content-qa:uplift and review reports/ielts-content-qa/learner-ready-blocklist.json for blocked question IDs.");
    result.canPublish = false;
  }
  return result;
}

function truthy(value: unknown) {
  return value === true || value === "true" || value === "yes" || value === "1";
}

export async function validateMockTestForStaging(mockTestId: string): Promise<MockStagedValidationResult> {
  const strictResult = await validateMockTestForPublish(mockTestId);
  const mockTest = await prisma.prodMockTest.findUnique({ where: { id: mockTestId } });
  if (!mockTest) {
    return {
      structurallyComplete: false,
      stagedReady: false,
      strictAcademicReady: false,
      learnerVisibleAllowed: false,
      publishAllowed: false,
      blockers: ["mock_test_not_found"],
      warnings: [],
      strictResult,
      moduleStatus: {
        ...strictResult.moduleStatus,
        readingSectionCount: 0,
        listeningSectionCount: 0,
        readingStructure: null,
        needsReadingHumanReview: false,
        pendingTts: false,
      },
    };
  }

  const [sections, links] = await Promise.all([
    prisma.prodMockTestSection.findMany({ where: { mockTestId }, orderBy: { sortOrder: "asc" } }),
    prisma.prodMockTestQuestion.findMany({ where: { mockTestId }, orderBy: { sortOrder: "asc" } }),
  ]);
  const metadata = parseJson(mockTest.metadataJson);
  const listeningSections = sections.filter((section) => section.skill === "listening");
  const readingSections = sections.filter((section) => section.skill === "reading");
  const writingSections = sections.filter((section) => section.skill === "writing");
  const speakingSections = sections.filter((section) => section.skill === "speaking");
  const linksBySection = new Map<string, string[]>();
  for (const link of links) {
    linksBySection.set(link.sectionId, [...(linksBySection.get(link.sectionId) || []), link.questionId]);
  }

  const listeningQuestionCount = listeningSections.reduce((sum, section) => sum + (linksBySection.get(section.id)?.length || 0), 0);
  const readingQuestionCount = readingSections.reduce((sum, section) => sum + (linksBySection.get(section.id)?.length || 0), 0);
  const writingTaskCount = writingSections.reduce((sum, section) => sum + (linksBySection.get(section.id)?.length || 0), 0);
  const speakingParts = Array.from(new Set(speakingSections.flatMap((section) => partsFromSettings(parseJson(section.settingsJson), section.title)).map(normalisePart)));
  const readingStructure = typeof metadata.readingStructure === "string" ? metadata.readingStructure : null;
  const needsReadingHumanReview = truthy(metadata.needsReadingHumanReview) || readingSections.some((section) => truthy(parseJson(section.settingsJson).needsReadingHumanReview));
  const pendingTts = truthy(metadata.ttsRenderRequired)
    || metadata.listeningAudioStatus === "pending_tts"
    || listeningSections.some((section) => {
      const settings = parseJson(section.settingsJson);
      return settings.audioStatus === "pending_tts" || truthy(settings.ttsRenderRequired) || truthy(settings.needsAudioRender);
    });
  const answerKeysReady = [...listeningSections, ...readingSections].every((section) => {
    const ids = linksBySection.get(section.id) || [];
    return ids.length > 0 && ids.every(questionHasObjectiveAnswer);
  });
  const promptsReady = [...writingSections, ...speakingSections].every((section) => {
    const ids = linksBySection.get(section.id) || [];
    return ids.length > 0 && ids.every(questionHasPrompt);
  });
  const structurallyComplete = listeningSections.length === 4
    && listeningQuestionCount === 40
    && readingSections.length === 3
    && readingQuestionCount === 40
    && writingTaskCount === 2
    && requiredSpeakingParts.every((part) => speakingParts.includes(part));
  const blockers: string[] = [];
  const warnings: string[] = [];
  if (!structurallyComplete) blockers.push("staged_structure_incomplete");
  if (!answerKeysReady) blockers.push("answer_keys_missing");
  if (!promptsReady) blockers.push("prompts_missing");
  if (pendingTts) blockers.push("audio_not_approved", "pending_tts");
  if (needsReadingHumanReview) blockers.push("reading_composite_section_needs_review");
  if (readingStructure === "staged_3_section_composite") warnings.push("Reading Section 3 is a staged composite and requires human review before learner publication.");
  if (mockTest.status === "published") warnings.push("Staged mocks must not be published until strict academic validation passes.");
  const stagedReady = structurallyComplete && answerKeysReady && promptsReady;
  const strictAcademicReady = strictResult.canPublish && !pendingTts && !needsReadingHumanReview && readingStructure !== "staged_3_section_composite";
  const publishAllowed = strictAcademicReady;
  const learnerVisibleAllowed = publishAllowed && mockTest.status === "published" && metadata.learnerVisible === true;
  return {
    structurallyComplete,
    stagedReady,
    strictAcademicReady,
    learnerVisibleAllowed,
    publishAllowed,
    blockers: Array.from(new Set(blockers)),
    warnings,
    strictResult,
    moduleStatus: {
      ...strictResult.moduleStatus,
      listening: {
        ...strictResult.moduleStatus.listening,
        questionCount: listeningQuestionCount,
        answerKeysReady: listeningSections.length > 0 && listeningSections.every((section) => (linksBySection.get(section.id) || []).every(questionHasObjectiveAnswer)),
      },
      reading: {
        ...strictResult.moduleStatus.reading,
        questionCount: readingQuestionCount,
        answerKeysReady: readingSections.length > 0 && readingSections.every((section) => (linksBySection.get(section.id) || []).every(questionHasObjectiveAnswer)),
      },
      writing: { ...strictResult.moduleStatus.writing, taskCount: writingTaskCount },
      speaking: { ...strictResult.moduleStatus.speaking, parts: speakingParts },
      readingSectionCount: readingSections.length,
      listeningSectionCount: listeningSections.length,
      readingStructure,
      needsReadingHumanReview,
      pendingTts,
    },
  };
}

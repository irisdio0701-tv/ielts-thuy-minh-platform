import { canUseInMockTest } from "@/modules/content/contentLifecycle";
import { getImportedQuestionBankItems, type QuestionSkill } from "@/modules/question-bank/ieltsQuestionBank";

export type MockTestSectionRequirement = {
  skill: QuestionSkill;
  title: string;
  requiredQuestions: number;
  timeLimitMinutes: number;
  notes: string;
};

export const FULL_IELTS_ACADEMIC_REQUIREMENTS: MockTestSectionRequirement[] = [
  {
    skill: "listening",
    title: "Listening",
    requiredQuestions: 40,
    timeLimitMinutes: 30,
    notes: "Four IELTS-style listening parts with verified audio, transcript, and answer keys.",
  },
  {
    skill: "reading",
    title: "Academic Reading",
    requiredQuestions: 40,
    timeLimitMinutes: 60,
    notes: "Three reading passages with 40 objective questions and evidence-linked answers.",
  },
  {
    skill: "writing",
    title: "Academic Writing",
    requiredQuestions: 2,
    timeLimitMinutes: 60,
    notes: "Task 1 and Task 2 prompts with IELTS writing rubrics.",
  },
  {
    skill: "speaking",
    title: "Speaking",
    requiredQuestions: 3,
    timeLimitMinutes: 14,
    notes: "Part 1, Part 2 cue card, and Part 3 discussion prompts with rubric and recording flow.",
  },
];

export function buildMockTestComposerPlan() {
  const items = getImportedQuestionBankItems();
  const usable = items.filter(canUseInMockTest);

  const sections = FULL_IELTS_ACADEMIC_REQUIREMENTS.map((requirement) => {
    const candidates = usable.filter((item) => item.skill === requirement.skill);
    const selected = candidates.slice(0, requirement.requiredQuestions);
    const missing = Math.max(0, requirement.requiredQuestions - selected.length);
    return {
      ...requirement,
      candidateCount: candidates.length,
      selectedQuestionIds: selected.map((item) => item.id),
      missing,
      publishable: missing === 0,
    };
  });

  const publishable = sections.every((section) => section.publishable);
  return {
    generatedAt: new Date().toISOString(),
    testType: "Full Academic IELTS Mock Test",
    policy: "Composer only selects items that pass the content lifecycle validation and canUseInMockTest gate. It never promotes generated content to published automatically.",
    totalImported: items.length,
    totalUsable: usable.length,
    publishable,
    sections,
    blockers: sections
      .filter((section) => !section.publishable)
      .map((section) => `${section.title} needs ${section.requiredQuestions} items but only ${section.candidateCount} are currently mock-test usable.`),
  };
}

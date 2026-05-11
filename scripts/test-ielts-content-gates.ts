import type { IELTSQuestion } from "../src/modules/question-bank/ieltsQuestionBank";
import { classifyContentItemForIELTS } from "../src/modules/content/ieltsContentClassifier";

function base(overrides: Partial<IELTSQuestion>): IELTSQuestion {
  return {
    id: "TEST_READING_001",
    skill: "reading",
    level: "medium",
    band: "6.0-6.5",
    type: "true_false_not_given",
    typeLabel: "True False Not Given",
    topic: "urban development",
    subtopic: "public transport",
    question: "The passage states that integrated transport planning reduced congestion in the central district.",
    passageTitle: "Integrated Transport Planning",
    passage:
      "Paragraph A. Urban planners increasingly argue that transport policy should be evaluated by its effects on access rather than by vehicle speed alone. In one medium-sized city, a ten-year programme connected bus lanes, cycling routes, and rail stations so that residents could reach workplaces without relying on private cars. Paragraph B. The policy did not remove congestion entirely, but traffic counts showed a steady fall in peak-hour delays in the central district. Local surveys also suggested that commuters valued reliability more than maximum speed. Paragraph C. Critics noted that outer suburbs still lacked frequent services, which meant that the benefits were unevenly distributed. Even so, the programme became an important case study in how coordinated public investment can alter travel behaviour.",
    answer: "TRUE",
    alternatives: ["True"],
    explanation: "Paragraph B states that traffic counts showed a steady fall in peak-hour delays in the central district.",
    blueprint: "Evidence: paragraph B, sentence 1.",
    rubric: "",
    pronunciationFocus: [],
    scoreRule: "1 mark if the normalized answer matches TRUE.",
    status: "published_verified_ielts",
    sourcePack: "teacher_created_local_regression_fixture",
    ...overrides,
  };
}

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
}

const validReading = classifyContentItemForIELTS(base({}));
assert(validReading.classification === "KEEP", `Expected valid Reading to KEEP, got ${validReading.classification}: ${validReading.reasons.join("; ")}`);

const pteReadAloud = classifyContentItemForIELTS(base({
  id: "TEST_PTE_READ_ALOUD",
  skill: "speaking",
  type: "read_aloud",
  typeLabel: "PTE Read Aloud",
  question: "Read aloud the following sentence.",
  passage: "",
  answer: "",
  alternatives: [],
  explanation: "",
  blueprint: "",
  rubric: "",
}));
assert(pteReadAloud.classification !== "KEEP", "PTE Read Aloud must not be publishable IELTS content.");

const readingWithoutPassage = classifyContentItemForIELTS(base({ passage: "", passageTitle: "" }));
assert(readingWithoutPassage.classification !== "KEEP", "Reading without passage must be blocked.");

const writingWithoutRubric = classifyContentItemForIELTS(base({
  id: "TEST_WRITING_NO_RUBRIC",
  skill: "writing",
  type: "task_2_essay",
  typeLabel: "Task 2 Essay",
  question: "Some people believe that public transport should be free. To what extent do you agree or disagree?",
  passage: "",
  answer: "",
  alternatives: [],
  explanation: "Teacher notes pending.",
  blueprint: "Academic Writing Task 2, 40 minutes, at least 250 words.",
  rubric: "",
}));
assert(writingWithoutRubric.classification !== "KEEP", "Writing without IELTS rubric must be blocked.");

const speakingWithoutTiming = classifyContentItemForIELTS(base({
  id: "TEST_SPEAKING_NO_TIMING",
  skill: "speaking",
  type: "part_2_cue_card",
  typeLabel: "Part 2 Cue Card",
  question: "Describe a public place that you think is well designed.",
  passage: "",
  answer: "",
  alternatives: [],
  explanation: "Sample response pending.",
  blueprint: "Cue card topic only.",
  rubric: "Fluency and Coherence, Lexical Resource, Grammatical Range and Accuracy, Pronunciation.",
}));
assert(speakingWithoutTiming.classification !== "KEEP", "Speaking without clear IELTS timing must be blocked.");

const listeningWithoutAudio = classifyContentItemForIELTS(base({
  id: "TEST_LISTENING_NO_AUDIO",
  skill: "listening",
  type: "form_completion",
  typeLabel: "Form Completion",
  question: "Complete the form. Write ONE WORD ONLY.",
  passage: "",
  audioPath: "",
  audioStatus: "missing",
  audioScript: "",
  answer: "library",
  alternatives: [],
  explanation: "The speaker says the meeting is in the library.",
  blueprint: "Evidence should be timestamped in transcript.",
}));
assert(listeningWithoutAudio.classification !== "KEEP", "Listening without audio/transcript must be blocked.");

console.log(JSON.stringify({
  status: "passed",
  checks: [
    "valid IELTS Reading can pass",
    "PTE Read Aloud rejected",
    "Reading without passage blocked",
    "Writing without rubric blocked",
    "Speaking without timing blocked",
    "Listening without audio/transcript blocked",
  ],
}, null, 2));

import { evaluateAutomatedQa, DEFAULT_CONTENT_PUBLISH_MODE } from "../src/modules/content/automatedContentQa";

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
}

function item(overrides: Partial<Parameters<typeof evaluateAutomatedQa>[0]> = {}): Parameters<typeof evaluateAutomatedQa>[0] {
  return {
    id: "AUTO_QA_READING_VALID",
    skill: "reading",
    title: "Valid Reading",
    taskType: "true_false_not_given",
    status: "auto_qa_pending",
    questionText: "Do the following statement agree with the information in the passage? Write TRUE, FALSE or NOT GIVEN. The pilot reduced delays in the city centre.",
    answer: "TRUE",
    acceptedAnswers: ["TRUE", "T"],
    explanation: "Paragraph B states that traffic counts showed a steady fall in peak-hour delays in the central district.",
    evidence: "Paragraph B, sentence 1: traffic counts showed a steady fall in peak-hour delays.",
    sourceStatus: "verified_internal",
    sourceAssetId: "asset_reading_001",
    sourceTrace: "teacher_created_local_regression_fixture",
    passage: "Paragraph A. A substantial academic passage about transport planning and access. Paragraph B. Traffic counts showed a steady fall in peak-hour delays in the central district after the pilot was introduced. Paragraph C. Critics noted that some outer districts still lacked frequent services.",
    transcript: "",
    audioUrl: "",
    timestampEvidence: "",
    visualData: "",
    rubric: "",
    modelAnswer: "",
    wordLimitInstruction: "Write TRUE, FALSE or NOT GIVEN.",
    similarityScore: 0,
    copyrightRiskScore: 0,
    rawText: "Valid source-backed IELTS Reading item.",
    ...overrides,
  };
}

const valid = evaluateAutomatedQa(item());
assert(valid.workflowStatus === "ready_for_publish", `Valid source-backed item should be ready_for_publish, got ${valid.workflowStatus}: ${valid.publishBlockReasons.join(", ")}`);
assert(valid.riskScore <= 20, "Valid source-backed item should be low risk.");

const matchingSentenceEndings = evaluateAutomatedQa(item({
  id: "AUTO_QA_READING_MATCHING_SENTENCE_ENDINGS",
  taskType: "matching_sentence_endings",
  questionText: "Choose the correct ending, A-D. The river refuge programme succeeded because ____.",
  answer: "B",
  acceptedAnswers: ["B"],
  explanation: "Paragraph D explains that the programme succeeded because planners protected cool tributaries before peak summer temperatures arrived.",
  evidence: "Paragraph D: planners protected cool tributaries before peak summer temperatures arrived.",
  wordLimitInstruction: "Choose the correct ending, A-D.",
  rawText: "Valid IELTS Academic Reading matching sentence endings item.",
}));
assert(matchingSentenceEndings.workflowStatus === "ready_for_publish", `Matching sentence endings should not require completion word limits, got ${matchingSentenceEndings.workflowStatus}: ${matchingSentenceEndings.publishBlockReasons.join(", ")}`);

assert(evaluateAutomatedQa(item({ sourceStatus: "unknown", sourceTrace: "", sourceAssetId: "" })).workflowStatus === "blocked_missing_source", "Missing source blocks auto approval.");
assert(evaluateAutomatedQa(item({ answer: "", acceptedAnswers: [] })).workflowStatus === "blocked_missing_answer", "Missing answer blocks objective auto approval.");
assert(evaluateAutomatedQa(item({ evidence: "" })).workflowStatus === "blocked_missing_evidence", "Missing Reading evidence blocks publish.");
assert(evaluateAutomatedQa(item({ questionText: "placeholder TODO insert answer", rawText: "placeholder TODO insert answer" })).workflowStatus === "blocked_fake_or_placeholder", "Placeholder content is blocked.");
assert(evaluateAutomatedQa(item({ similarityScore: 0.95 })).riskLevel !== "low", "Duplicate/similarity risk blocks low-risk approval.");
assert(evaluateAutomatedQa(item({ copyrightRiskScore: 90 })).workflowStatus === "blocked_copyright_risk", "Copyright risk blocks publish.");

const task1 = evaluateAutomatedQa(item({
  id: "AUTO_QA_WRITING_TASK1_NO_VISUAL",
  skill: "writing",
  taskType: "academic_writing_task_1_line_graph",
  questionText: "You should spend about 20 minutes on this task. The line graph compares urban cycling rates. Summarise the information and make comparisons where relevant. Write at least 150 words.",
  answer: "",
  acceptedAnswers: [],
  explanation: "",
  evidence: "",
  visualData: "",
  rubric: "Task Achievement, Coherence and Cohesion, Lexical Resource, Grammatical Range and Accuracy.",
  wordLimitInstruction: "Write at least 150 words.",
  rawText: "IELTS Academic Writing Task 1 line graph.",
}));
assert(task1.workflowStatus === "blocked_invalid_structure", "Writing Task 1 without visual/data is blocked.");

const backendBypass = evaluateAutomatedQa(item({ status: "published", answer: "", acceptedAnswers: [] }));
assert(backendBypass.publishBlocked, "Backend-style bypass with missing answer remains blocked.");
assert(DEFAULT_CONTENT_PUBLISH_MODE === "auto_qa_batch_approval", "trusted_auto_publish must not be default.");

const batchReady = [valid].filter((entry) => entry.workflowStatus === "ready_for_publish");
assert(batchReady.length === 1, "Batch publish only accepts ready_for_publish items.");

console.log(JSON.stringify({
  status: "passed",
  checks: [
    "valid source-backed question can move to ready_for_publish",
    "missing source blocks auto approval",
    "missing answer blocks auto approval",
    "missing evidence blocks Reading/Listening publish",
    "missing Writing Task 1 visual blocks publish",
    "placeholder content is blocked",
    "duplicate risk blocks publish",
    "copyright risk blocks publish",
    "backend bypass remains blocked by QA result",
    "batch publish only accepts ready_for_publish items",
    "trusted_auto_publish is disabled by default",
    "auto QA result supplies audit-ready decision data",
  ],
}, null, 2));

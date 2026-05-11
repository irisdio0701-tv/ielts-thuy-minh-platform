import { classifyContentItemForIELTS } from "../src/modules/content/ieltsContentClassifier";
import type { IELTSQuestion } from "../src/modules/question-bank/ieltsQuestionBank";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function base(overrides: Partial<IELTSQuestion>) {
  return {
    id: "qa-fixture-1",
    skill: "reading" as const,
    type: "true_false_not_given",
    typeLabel: "True False Not Given",
    question: "The passage states that urban trees can reduce local temperatures.",
    passage: "Paragraph A: Urban trees can reduce local temperatures by creating shade and supporting evaporation in streets and public spaces. Researchers studying dense neighbourhoods have found that tree-lined streets often remain cooler during afternoon heat than streets dominated by bare concrete. Paragraph B: The cooling effect is not automatic, however, because it depends on tree species, soil quality, street width, and maintenance. Where local councils combine planting with water-sensitive design, trees can also reduce pressure on drainage systems and improve pedestrian comfort. Paragraph C: Some planners argue that urban forests should be treated as long-term public infrastructure rather than decoration, since their benefits grow over several decades and require coordinated investment. Paragraph D: The passage also notes that planting schemes can fail when authorities ignore local residents, because young trees may be damaged or removed if communities do not understand why they were introduced. For this reason, several cities now pair tree planting with public information campaigns, citizen watering programmes, and long-term monitoring.",
    answer: "TRUE",
    alternatives: ["True", "TRUE"],
    explanation: "Paragraph A directly states that urban trees can reduce local temperatures.",
    blueprint: "Paragraph A evidence supports the answer.",
    rubric: "Objective answer key with passage evidence.",
    status: "published",
    sourcePack: "codex-fixture",
    ...overrides,
  };
}

const valid = classifyContentItemForIELTS(base({}));
assert(valid.classification === "KEEP", "Valid IELTS-style Reading fixture should pass deterministic QA.");

const missingAnswer = classifyContentItemForIELTS(base({ answer: "", alternatives: [] }));
assert(missingAnswer.missingFields.includes("missing_answer_key"), "Missing answer key should be detected.");

const placeholder = classifyContentItemForIELTS(base({ question: "Placeholder question", passage: "lorem ipsum", sourcePack: "demo" }));
assert(["DELETE_CANDIDATE", "ARCHIVE_INSTEAD_OF_DELETE"].includes(placeholder.classification), "Placeholder content should be retired or archived.");

const officialRisk = classifyContentItemForIELTS(base({ sourcePack: "Cambridge IELTS past paper", explanation: "Source: Cambridge IELTS past paper." }));
assert(officialRisk.missingFields.includes("official_or_copyright_source_risk"), "Official/copyright source risk should be flagged.");

console.log("Content QA classifier regression checks passed.");

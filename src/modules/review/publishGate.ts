import { validateRequiredFields } from "@/modules/shared/contentLifecycle";
import type { ContentItem, ContentStatus } from "@/modules/shared/types";
import { canBatchPublishAfterAutoQa, evaluateAutomatedContentQa } from "@/modules/content/automatedContentQa";

export type PublishGateRequirement = {
  id: string;
  label: string;
  status: "pass" | "warning" | "blocking";
  detail: string;
};

export type PublishGateResult = {
  ok: boolean;
  canPublish: boolean;
  blockers: PublishGateRequirement[];
  warnings: PublishGateRequirement[];
  checklist: PublishGateRequirement[];
};

const publishableStatuses: ContentStatus[] = ["ready_for_publish", "teacher_reviewed", "approved", "published"];
const verifiedAnswerKeyStatuses = new Set([
  "teacher_verified",
  "admin_approved",
  "published",
  "TEACHER_VERIFIED",
  "ADMIN_APPROVED",
  "PUBLISHED",
]);
const verifiedAudioStatuses = new Set(["verified", "approved", "published", "VERIFIED", "APPROVED", "PUBLISHED"]);

function text(payload: Record<string, unknown>, field: string) {
  const value = payload[field];
  return typeof value === "string" ? value.trim() : "";
}

function list(payload: Record<string, unknown>, field: string) {
  const value = payload[field];
  return Array.isArray(value) ? value.filter(Boolean).map(String) : [];
}

function rubricHasCriteria(payload: Record<string, unknown>, field: string, patterns: RegExp[]) {
  const value = payload[field];
  const values = Array.isArray(value) ? value.map(String) : [String(value ?? "")];
  const combined = values.join(" ");
  return patterns.every((pattern) => pattern.test(combined));
}

function wordCount(value: string) {
  return value.split(/\s+/).filter(Boolean).length;
}

function requirement(
  id: string,
  label: string,
  status: PublishGateRequirement["status"],
  detail: string,
): PublishGateRequirement {
  return { id, label, status, detail };
}

function hasAnyText(payload: Record<string, unknown>, fields: string[]) {
  return fields.some((field) => text(payload, field).length > 0);
}

function getAnswerKeyStatus(item: ContentItem) {
  const status = text(item.payload, "answerKeyStatus") || text(item.payload, "verificationStatus");
  if (status) return status;
  if (["teacher_reviewed", "approved", "published"].includes(item.reviewStatus)) return "teacher_verified";
  return "unverified";
}

function buildCommonRequirements(item: ContentItem): PublishGateRequirement[] {
  const validation = validateRequiredFields(item);
  const explanation = text(item.payload, "explanation");
  const autoQa = evaluateAutomatedContentQa(item);
  const humanReviewed = ["teacher_reviewed", "approved", "published"].includes(item.publicationStatus);
  const autoQaReady = canBatchPublishAfterAutoQa(autoQa);

  return [
    requirement(
      "review_status",
      "Review or automated QA status",
      publishableStatuses.includes(item.publicationStatus) && (humanReviewed || autoQaReady) ? "pass" : "blocking",
      humanReviewed
        ? "The content has a teacher/admin review or approval signal."
        : autoQaReady
          ? "The content is ready_for_publish after strict automated QA and awaits batch owner approval."
          : "Content must be teacher/admin reviewed or ready_for_publish with passed automated QA before publishing.",
    ),
    requirement(
      "auto_qa_risk",
      "Automated QA risk",
      humanReviewed || autoQaReady ? "pass" : "blocking",
      humanReviewed
        ? "Human review can satisfy the risk gate."
        : autoQaReady
          ? `Automated QA passed with risk score ${autoQa.riskScore}.`
          : `Automated QA did not pass. Risk score ${autoQa.riskScore}; blockers: ${autoQa.publishBlockReasons.join(", ") || "none"}.`,
    ),
    requirement(
      "required_fields",
      "Required fields",
      validation.ok ? "pass" : "blocking",
      validation.ok
        ? "All required fields for this skill are present."
        : `Missing required fields: ${validation.missing.join(", ")}.`,
    ),
    requirement(
      "quality_explanation",
      "Explanation quality",
      explanation && wordCount(explanation) >= 6 ? "pass" : item.skill === "vocab" ? "warning" : "blocking",
      explanation && wordCount(explanation) >= 6
        ? "Explanation is long enough for student review."
        : "Student-facing practice needs a useful explanation, not a placeholder.",
    ),
  ];
}

function buildAnswerKeyRequirements(item: ContentItem): PublishGateRequirement[] {
  if (!["reading", "listening"].includes(item.skill)) return [];
  const acceptedAnswers = list(item.payload, "acceptableAnswers");
  const answerKeyStatus = getAnswerKeyStatus(item);

  return [
    requirement(
      "answer_key_present",
      "Answer key present",
      text(item.payload, "correctAnswer") && acceptedAnswers.length > 0 ? "pass" : "blocking",
      text(item.payload, "correctAnswer") && acceptedAnswers.length > 0
        ? "Correct answer and accepted alternatives are present."
        : "Objective questions require correctAnswer and acceptableAnswers before publishing.",
    ),
    requirement(
      "answer_key_verified",
      "Answer key verified",
      verifiedAnswerKeyStatuses.has(answerKeyStatus) ? "pass" : "blocking",
      verifiedAnswerKeyStatuses.has(answerKeyStatus)
        ? "Answer key has a teacher/admin verification signal."
        : "Generated/imported answer keys must be teacher verified or admin approved before publishing.",
    ),
  ];
}

function buildReadingRequirements(item: ContentItem): PublishGateRequirement[] {
  if (item.skill !== "reading") return [];
  const passage = text(item.payload, "passageText") || text(item.payload, "passage");

  return [
    requirement(
      "reading_passage",
      "Linked Reading passage",
      passage ? (wordCount(passage) >= 120 ? "pass" : "blocking") : "blocking",
      passage
        ? wordCount(passage) >= 120
          ? "A Reading passage is linked and has enough substance for IELTS-style practice."
          : "Reading passage is too short for production IELTS-style practice."
        : "Reading questions cannot publish without a linked passage.",
    ),
    requirement(
      "reading_evidence",
      "Evidence location",
      hasAnyText(item.payload, ["evidence", "evidenceLocation", "paragraphReference"]) ? "pass" : "blocking",
      hasAnyText(item.payload, ["evidence", "evidenceLocation", "paragraphReference"])
        ? "Evidence is available for answer explanation."
        : "Reading answer explanations must map to passage evidence.",
    ),
  ];
}

function buildListeningRequirements(item: ContentItem): PublishGateRequirement[] {
  if (item.skill !== "listening") return [];
  const audioUrl = text(item.payload, "audioUrl") || text(item.payload, "audioPath") || text(item.payload, "cdnUrl");
  const audioStatus = text(item.payload, "audioStatus") || text(item.payload, "audioAssetStatus");

  return [
    requirement(
      "listening_transcript",
      "Listening transcript",
      text(item.payload, "transcript") ? "pass" : "blocking",
      text(item.payload, "transcript")
        ? "Transcript is available for teacher/admin evidence review."
        : "Listening questions cannot publish without a transcript.",
    ),
    requirement(
      "listening_audio_asset",
      "Verified audio asset",
      audioUrl && verifiedAudioStatuses.has(audioStatus) ? "pass" : "blocking",
      audioUrl && verifiedAudioStatuses.has(audioStatus)
        ? "Audio file URL and verified status are present."
        : "Listening questions cannot publish until audio is uploaded and verified.",
    ),
  ];
}

function buildWritingRequirements(item: ContentItem): PublishGateRequirement[] {
  if (item.skill !== "writing") return [];
  const hasRubric = rubricHasCriteria(item.payload, "rubric", [/Task\s+(Achievement|Response)|Achievement|Response/i, /Coherence/i, /Lexical/i, /Grammar|Grammatical/i]);

  return [
    requirement(
      "writing_rubric",
      "Writing rubric",
      hasRubric ? "pass" : "blocking",
      hasRubric
        ? "The writing task includes the four IELTS criteria."
        : "Writing tasks need all four IELTS scoring criteria before publishing.",
    ),
  ];
}

function buildSpeakingRequirements(item: ContentItem): PublishGateRequirement[] {
  if (item.skill !== "speaking") return [];
  const hasRubric = rubricHasCriteria(item.payload, "rubric", [/Fluency/i, /Lexical/i, /Grammar|Grammatical/i, /Pronunciation/i]);

  return [
    requirement(
      "speaking_rubric",
      "Speaking rubric",
      hasRubric ? "pass" : "blocking",
      hasRubric
        ? "The speaking set includes the four IELTS criteria."
        : "Speaking tasks need all four IELTS scoring criteria before publishing.",
    ),
  ];
}

export function evaluateContentPublishGate(item: ContentItem): PublishGateResult {
  const checklist = [
    ...buildCommonRequirements(item),
    ...buildAnswerKeyRequirements(item),
    ...buildReadingRequirements(item),
    ...buildListeningRequirements(item),
    ...buildWritingRequirements(item),
    ...buildSpeakingRequirements(item),
  ];
  const blockers = checklist.filter((entry) => entry.status === "blocking");
  const warnings = checklist.filter((entry) => entry.status === "warning");

  return {
    ok: blockers.length === 0,
    canPublish: blockers.length === 0,
    blockers,
    warnings,
    checklist,
  };
}

import type { ContentItem, ContentStatus, Skill } from "./types";
export const contentStatuses: ContentStatus[] = [
  "draft",
  "auto_qa_pending",
  "auto_qa_passed",
  "auto_qa_failed",
  "blocked_fake_or_placeholder",
  "blocked_missing_source",
  "blocked_missing_answer",
  "blocked_missing_evidence",
  "blocked_invalid_structure",
  "blocked_copyright_risk",
  "needs_teacher_review",
  "needs_admin_review",
  "ready_for_publish",
  "draft_for_human_review",
  "synthetic_draft_needs_review",
  "ai_checked",
  "teacher_reviewed",
  "approved",
  "published",
  "archived",
  "needs_revision",
];
export function isStudentVisible(item: Pick<ContentItem, "publicationStatus">) { return item.publicationStatus === "published"; }
export function validateRequiredFields(item: ContentItem): { ok: boolean; missing: string[] } {
  const payload = item.payload;
  const rules: Record<Skill, string[]> = { reading: ["questionText", "correctAnswer", "acceptableAnswers", "explanation", "questionType"], listening: ["questionText", "correctAnswer", "explanation"], writing: ["prompt", "taskType", "rubric"], speaking: ["topic", "part1", "part2", "part3", "rubric"], vocab: ["term", "partOfSpeech", "englishDefinition", "vietnameseMeaning", "exampleSentence"] };
  const missing = rules[item.skill].filter((field) => payload[field] === undefined || payload[field] === null || payload[field] === "");
  return { ok: missing.length === 0, missing };
}
export function transitionStatus(item: ContentItem, nextStatus: ContentStatus, actorId: string, note?: string) {
  return { item: { ...item, publicationStatus: nextStatus, reviewStatus: nextStatus, reviewNote: note ?? "Changed to " + nextStatus }, auditLog: { contentId: item.id, oldStatus: item.publicationStatus, newStatus: nextStatus, changedBy: actorId, changedAt: new Date().toISOString(), note: note ?? "Status changed through admin workflow", actionType: nextStatus } };
}

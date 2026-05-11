export type Skill = "reading" | "listening" | "writing" | "speaking" | "vocab";
export type ContentStatus =
  | "draft"
  | "auto_qa_pending"
  | "auto_qa_passed"
  | "auto_qa_failed"
  | "blocked_fake_or_placeholder"
  | "blocked_missing_source"
  | "blocked_missing_answer"
  | "blocked_missing_evidence"
  | "blocked_invalid_structure"
  | "blocked_copyright_risk"
  | "needs_teacher_review"
  | "needs_admin_review"
  | "ready_for_publish"
  | "draft_for_human_review"
  | "synthetic_draft_needs_review"
  | "ai_checked"
  | "teacher_reviewed"
  | "approved"
  | "published"
  | "archived"
  | "needs_revision";
export type UserRole = "student" | "teacher" | "admin" | "content_reviewer" | "super_admin";
export type ContentItem = { id: string; contentType: string; skill: Skill; title: string; topic: string; difficulty: "medium" | "high" | "very_high" | "mixed"; questionType?: string; publicationStatus: ContentStatus; reviewStatus: ContentStatus; reviewNote: string; payload: Record<string, unknown> };
export type ApiResponse<T> = { ok: boolean; data: T | null; error: null | { code: string; message: string } };

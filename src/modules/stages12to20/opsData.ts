export type Status = "ready" | "needs_config" | "blocked" | "planned";
export type RiskLevel = "low" | "medium" | "high" | "critical";

export const stagePackSummary = [
  { stage: 12, name: "Production Deployment + DevOps", status: "ready", focus: "env validation, health checks, security, backup, monitoring, rollback" },
  { stage: 13, name: "QA + Automated Testing + UAT", status: "ready", focus: "automated smoke tests, UAT scripts, regression gates, bug triage" },
  { stage: 14, name: "Content QA + Compliance", status: "ready", focus: "editorial workflow, answer key audit, reports, compliance labels" },
  { stage: 15, name: "AI/ML Training Data + MLOps", status: "ready", focus: "dataset registry, label governance, anonymised exports, evaluation harness" },
  { stage: 16, name: "Notifications + Support + CRM", status: "ready", focus: "notification center, support tickets, email templates, CRM-lite timeline" },
  { stage: 17, name: "Mobile/PWA + Accessibility + Performance", status: "ready", focus: "PWA manifest, offline page, mobile nav, accessibility and performance metrics" },
  { stage: 18, name: "Launch/Growth Operations", status: "planned", focus: "not provided in this upload batch" },
  { stage: 19, name: "Future AI Teacher Readiness", status: "ready", focus: "context API, guardrails, prompt templates, readiness only, chat disabled" },
  { stage: 20, name: "Master Orchestration + Handoff", status: "ready", focus: "dependency map, acceptance matrix, release milestones, risk register" }
] as const;

export const featureFlags = [
  { key: "payments_enabled", enabled: false, owner: "billing", note: "Payment and subscription flows are intentionally excluded from the current production scope." },
  { key: "ai_scoring_enabled", enabled: true, owner: "scoring", note: "Internal learning estimates only." },
  { key: "teacher_review_enabled", enabled: true, owner: "teacher_review", note: "Stage 8 review workflow is visible." },
  { key: "large_imports_enabled", enabled: false, owner: "content_ops", note: "Enable only after staging import validation and backup." },
  { key: "analytics_snapshots_enabled", enabled: true, owner: "analytics", note: "Stage 10 snapshots use persisted analytics records." },
  { key: "new_scoring_engine_enabled", enabled: false, owner: "mlops", note: "Requires Stage 15 evaluation gate." },
  { key: "AI_TEACHER_ENABLED", enabled: false, owner: "future_ai_teacher", note: "Stage 19 readiness only. No chat/tutor UI is built." }
] as const;

export const environmentRequirements = [
  "NODE_ENV", "APP_ENV", "APP_URL", "NEXT_PUBLIC_APP_URL", "DATABASE_URL", "DIRECT_DATABASE_URL", "AUTH_SECRET", "JWT_SECRET", "SESSION_SECRET", "STORAGE_PROVIDER", "STORAGE_BUCKET", "STORAGE_REGION", "STORAGE_ENDPOINT", "STORAGE_ACCESS_KEY_ID", "STORAGE_SECRET_ACCESS_KEY", "STORAGE_PUBLIC_BASE_URL", "EMAIL_PROVIDER", "EMAIL_FROM", "BILLING_PROVIDER", "STRIPE_SECRET_KEY", "STRIPE_PUBLISHABLE_KEY", "STRIPE_WEBHOOK_SECRET", "SENTRY_DSN", "LOG_LEVEL", "ERROR_TRACKING_ENABLED"
];

export function validateEnvironment(env: Record<string, string | undefined>) {
  const paymentDisabled = !env.BILLING_PROVIDER || env.BILLING_PROVIDER === "disabled";
  const errorTrackingDisabled = env.ERROR_TRACKING_ENABLED !== "true";
  const optionalWhenDisabled = new Set([
    ...(paymentDisabled ? ["STRIPE_SECRET_KEY", "STRIPE_PUBLISHABLE_KEY", "STRIPE_WEBHOOK_SECRET"] : []),
    ...(errorTrackingDisabled ? ["SENTRY_DSN"] : [])
  ]);
  const missing = environmentRequirements.filter((key) => {
    if (optionalWhenDisabled.has(key)) return false;
    return !env[key] || String(env[key]).includes("replace-with");
  });
  const publicSecrets = Object.keys(env).filter((key) => key.startsWith("NEXT_PUBLIC_") && /SECRET|KEY|TOKEN|PASS/.test(key));
  return { ok: missing.length === 0 && publicSecrets.length === 0, missing, publicSecrets, checkedAt: new Date().toISOString() };
}

export const healthSnapshot = {
  service: "ielts-ai-platform",
  env: process.env.APP_ENV || process.env.NODE_ENV || "development",
  appVersion: process.env.APP_VERSION || "0.1.0-stage20",
  deploymentVersion: process.env.GIT_COMMIT_SHA || "local-dev",
  database: process.env.DATABASE_URL ? "configured" : "missing_database_url",
  storage: process.env.STORAGE_PROVIDER ? "configured" : "needs_config",
  worker: "not_required_for_local_development",
  webhook: process.env.BILLING_PROVIDER === "disabled" ? "payment_excluded" : process.env.STRIPE_WEBHOOK_SECRET ? "configured" : "needs_config",
  lastBackup: "D:/IELTS AI PLATFORM STORAGE/backups",
  lastImport: "seed/import scripts available for development and staging",
  recentErrors: [] as string[]
};

export const securityControls = [
  { control: "Security headers", status: "ready", detail: "CSP, frame, content-type, referrer, permissions, and HSTS production headers configured." },
  { control: "Published content gate", status: "ready", detail: "Student-facing modules are designed to show published content only." },
  { control: "Private signed URLs", status: "needs_config", detail: "Storage provider keys are required before real private audio URLs are issued." },
  { control: "Billing webhook verification", status: "ready", detail: "Webhook secret verification activates when real secret is configured." },
  { control: "Admin audit logs", status: "ready", detail: "Billing, content QA, support, and readiness actions have audit-log records in scaffold." }
] as const;

export const launchChecklist = [
  "production env vars configured", "staging env vars configured", "production build passes", "database migration tested on staging", "backup before migration", "daily backup configured", "restore tested", "storage bucket configured", "private audio uses signed URLs", "health endpoints work", "admin system page works", "payment webhooks verified if enabled", "domain SSL active", "student smoke test passed", "teacher smoke test passed", "admin smoke test passed", "support email ready", "rollback plan documented", "Estimated IELTS-style Band wording checked"
];

export const qaSuites = [
  { id: "qa_auth_rbac", area: "Auth + RBAC", cases: 8, status: "planned", command: "npm.cmd run qa:smoke", risk: "high" },
  { id: "qa_content_publish", area: "Content publishing", cases: 9, status: "ready", command: "npm.cmd run validate:content", risk: "high" },
  { id: "qa_scoring", area: "Scoring engines", cases: 14, status: "ready", command: "npm.cmd run qa:smoke", risk: "high" },
  { id: "qa_student_journey", area: "Student journey", cases: 7, status: "planned", command: "manual UAT", risk: "medium" },
  { id: "qa_teacher_admin", area: "Teacher/admin workflow", cases: 8, status: "planned", command: "manual UAT", risk: "medium" },
  { id: "qa_billing", area: "Billing entitlements", cases: 7, status: "ready", command: "POST /api/entitlements/check", risk: "high" },
  { id: "qa_production_smoke", area: "Production smoke", cases: 10, status: "ready", command: "npm.cmd run qa:smoke", risk: "critical" }
] as const;

export const uatScripts = [
  { file: "docs/uat/UAT_student_new_user.md", owner: "QA", status: "ready" },
  { file: "docs/uat/UAT_student_practice.md", owner: "QA", status: "ready" },
  { file: "docs/uat/UAT_teacher_review.md", owner: "QA", status: "ready" },
  { file: "docs/uat/UAT_admin_content_publish.md", owner: "QA", status: "ready" },
  { file: "docs/uat/UAT_admin_analytics.md", owner: "QA", status: "ready" },
  { file: "docs/uat/UAT_billing_if_enabled.md", owner: "QA", status: "ready" },
  { file: "docs/uat/UAT_production_smoke_test.md", owner: "QA", status: "ready" }
] as const;

export const bugTriageSeverities = [
  { severity: "blocker", releaseRule: "release cannot proceed", example: "student private data exposed" },
  { severity: "critical", releaseRule: "release cannot proceed", example: "payment credit ledger broken" },
  { severity: "major", releaseRule: "requires owner sign-off", example: "teacher review flow partially blocked" },
  { severity: "minor", releaseRule: "can ship with ticket", example: "copy issue in admin table" },
  { severity: "cosmetic", releaseRule: "can ship", example: "spacing issue" }
] as const;

export const contentQaDimensions = [
  "format correctness", "answer key correctness", "explanation accuracy", "evidence support", "difficulty fit", "topic relevance", "grammar quality", "naturalness", "copyright originality", "trademark-safe wording", "student learning value", "metadata completeness"
];

export const contentQaItems = [
  { id: "READ_Q_0001", skill: "reading", status: "approved", reviewer: "editor_demo", compliance: "checked", score: 94, flags: [] as string[] },
  { id: "LIST_Q_0002", skill: "listening", status: "needs_revision", reviewer: "teacher_demo", compliance: "pending", score: 71, flags: ["answer_key_audit", "audio_timing_review"] },
  { id: "BOOK_LESSON_0001", skill: "book", status: "editor_review", reviewer: "editor_demo", compliance: "pending", score: 82, flags: ["citation_check"] }
] as const;

export const contentReports = [
  { id: "report_001", contentId: "LIST_Q_0002", reason: "audio problem", status: "open", priority: "high", createdBy: "student_demo_001" },
  { id: "report_002", contentId: "READ_Q_0001", reason: "explanation unclear", status: "triaged", priority: "medium", createdBy: "teacher_demo_001" }
] as const;

export const mlopsDatasets = [
  { datasetId: "writing_teacher_reviewed", name: "Writing teacher reviewed", version: "2026.05.readiness", source: "teacher_reviews", labelType: "teacher_reviewed_label", recordCount: 128, anonymised: true, exportPath: "exports/mlops/writing_teacher_reviewed.jsonl", status: "ready" },
  { datasetId: "speaking_teacher_reviewed", name: "Speaking teacher reviewed", version: "2026.05.readiness", source: "speaking_reviews", labelType: "teacher_reviewed_label", recordCount: 84, anonymised: true, exportPath: "exports/mlops/speaking_teacher_reviewed.jsonl", status: "ready" },
  { datasetId: "calibration_gold_set", name: "Calibration gold set", version: "2026.05.readiness", source: "double_review", labelType: "double_teacher_reviewed_label", recordCount: 32, anonymised: true, exportPath: "exports/mlops/calibration_gold_set.jsonl", status: "needs_more_records" },
  { datasetId: "speaking_audio_synthetic", name: "Speaking synthetic audio", version: "2026.05.readiness", source: "synthetic_blueprint", labelType: "synthetic_weak_label", recordCount: 48, anonymised: true, exportPath: "exports/mlops/speaking_audio_synthetic.jsonl", status: "weak_label_only" }
] as const;

export const engineVersions = [
  { engineName: "writing_scoring", engineVersion: "stage7-readiness", modelName: "rules+rubric", promptVersion: "none", active: true, evaluation: { meanDifference: 0.25, sampleSize: 24 }, rollbackVersion: "stage6-readiness" },
  { engineName: "speaking_scoring", engineVersion: "stage7-readiness", modelName: "rules+fluency", promptVersion: "none", active: true, evaluation: { meanDifference: 0.5, sampleSize: 18 }, rollbackVersion: "stage6-readiness" },
  { engineName: "reading_validation", engineVersion: "stage7-readiness", modelName: "deterministic", promptVersion: "none", active: true, evaluation: { exactness: 0.98, sampleSize: 140 }, rollbackVersion: "stage6-readiness" }
] as const;

export const notifications = [
  { id: "notif_001", type: "study_plan_ready", channel: "in_app", title: "Your study plan is ready", body: "Start with your Reading weakness task today.", unread: true, actionHref: "/study-plan" },
  { id: "notif_002", type: "writing_feedback_ready", channel: "in_app", title: "Writing feedback is ready", body: "Review criterion feedback and next practice task.", unread: true, actionHref: "/review-center" },
  { id: "notif_003", type: "credits_low", channel: "email", title: "Writing credits are running low", body: "Buy credits or upgrade before your next correction.", unread: false, actionHref: "/billing/credits" }
] as const;

export const supportTickets = [
  { id: "ticket_001", category: "content issue", subject: "Listening answer seems unclear", status: "open", priority: "high", studentId: "student_demo_001", assignedTo: "support_demo", updatedAt: "2026-05-06" },
  { id: "ticket_002", category: "billing issue", subject: "Credit pack question", status: "waiting_student", priority: "medium", studentId: "student_demo_001", assignedTo: "admin_demo", updatedAt: "2026-05-05" }
] as const;

export const emailTemplates = [
  "welcome", "verify_email", "password_reset", "placement_completed", "study_plan_ready", "writing_feedback_ready", "speaking_feedback_ready", "teacher_review_completed", "daily_practice_reminder", "payment_failed", "subscription_started", "support_ticket_reply"
].map((key) => ({ key, status: "draft_ready", channel: "email", variables: ["student_name", "action_url"], auditRequired: true }));

export const crmTimeline = [
  { id: "crm_001", type: "placement_completed", title: "Placement completed", detail: "Estimated IELTS-style Band baseline created.", date: "2026-05-01" },
  { id: "crm_002", type: "teacher_review_completed", title: "Teacher review released", detail: "Writing Task 2 feedback released to student.", date: "2026-05-04" },
  { id: "crm_003", type: "support_ticket_update", title: "Support ticket opened", detail: "Listening answer clarity report is under review.", date: "2026-05-06" }
] as const;

export const mobileReadiness = [
  { area: "PWA manifest", status: "ready", target: "installable metadata and icons" },
  { area: "Offline-safe mode", status: "ready", target: "offline page and static cache; no private content cache" },
  { area: "Mobile navigation", status: "ready", target: "bottom navigation for core student routes" },
  { area: "Accessibility", status: "ready", target: "focus states, semantic regions, labels, contrast" },
  { area: "Performance", status: "ready", target: "static pages, lazy-friendly route split, metrics endpoint" },
  { area: "Audio upload retry", status: "planned", target: "requires real upload provider" }
] as const;

export const aiTeacherReadiness = {
  featureFlag: "AI_TEACHER_ENABLED=false",
  chatBuilt: false,
  contextApi: "/api/internal/ai-teacher/context",
  allowedContext: ["target band", "current estimated bands", "study plan", "weakness tags", "recent attempts", "wrong question categories", "feedback summaries", "vocab progress", "book progress", "AI-visible teacher notes"],
  blockedContext: ["billing private data", "other student data", "private teacher notes", "internal calibration labels", "payment secrets"],
  guardrails: ["never guarantee outcomes", "use Estimated IELTS-style Band", "recommend teacher review for Writing/Speaking uncertainty", "do not expose private data", "do not override teacher-reviewed feedback without flag"]
};

export const aiKnowledgeItems = [
  { sourceId: "BOOK_LESSON_0001", sourceType: "published_lesson", publicationStatus: "published", reviewStatus: "approved", aiAllowed: true, referenceTitle: "Reading T/F/NG strategy", lastReviewedAt: "2026-05-06" },
  { sourceId: "VOCAB_0001", sourceType: "vocab_entry", publicationStatus: "published", reviewStatus: "approved", aiAllowed: true, referenceTitle: "Academic collocations set", lastReviewedAt: "2026-05-05" },
  { sourceId: "TEACHER_NOTE_PRIVATE", sourceType: "teacher_note", publicationStatus: "private", reviewStatus: "hidden", aiAllowed: false, referenceTitle: "Private teacher note", lastReviewedAt: "2026-05-06" }
] as const;

export const promptTemplates = [
  { templateKey: "system_prompt_template", version: "future-v0", status: "stored_disabled", lastReviewedAt: "2026-05-06" },
  { templateKey: "skill_feedback_template", version: "future-v0", status: "stored_disabled", lastReviewedAt: "2026-05-06" },
  { templateKey: "study_plan_template", version: "future-v0", status: "stored_disabled", lastReviewedAt: "2026-05-06" },
  { templateKey: "writing_feedback_template", version: "future-v0", status: "stored_disabled", lastReviewedAt: "2026-05-06" },
  { templateKey: "speaking_feedback_template", version: "future-v0", status: "stored_disabled", lastReviewedAt: "2026-05-06" },
  { templateKey: "vocab_lesson_template", version: "future-v0", status: "stored_disabled", lastReviewedAt: "2026-05-06" }
] as const;

export const dependencyMap = [
  { stage: 5, name: "Website Platform", dependsOn: "none", status: "implemented", risk: "medium" },
  { stage: 6, name: "Database + Import + Auth + Role", dependsOn: "Stage 5", status: "implemented with readiness gates", risk: "high" },
  { stage: 7, name: "Student Learning Flow + Placement", dependsOn: "Stage 6", status: "implemented with readiness gates", risk: "high" },
  { stage: 8, name: "Teacher Review + Calibration", dependsOn: "Stage 7", status: "implemented", risk: "high" },
  { stage: 9, name: "Book/Tips CMS", dependsOn: "Stage 6", status: "implemented", risk: "medium" },
  { stage: 10, name: "Analytics + Reports", dependsOn: "Stages 7-9", status: "implemented", risk: "medium" },
  { stage: 11, name: "Payment + Credits", dependsOn: "Auth + Billing Provider", status: "implemented with readiness gates", risk: "critical" },
  { stage: 12, name: "Production Deployment", dependsOn: "Stages 5-11", status: "implemented readiness", risk: "critical" },
  { stage: 13, name: "QA + UAT", dependsOn: "Stages 5-12", status: "implemented readiness", risk: "critical" },
  { stage: 14, name: "Content QA + Compliance", dependsOn: "Content + Admin", status: "implemented readiness", risk: "high" },
  { stage: 15, name: "AI/ML + MLOps", dependsOn: "Teacher review + consent", status: "implemented readiness", risk: "high" },
  { stage: 16, name: "Notifications + Support", dependsOn: "Users + Email", status: "implemented readiness", risk: "medium" },
  { stage: 17, name: "Mobile/PWA + Accessibility", dependsOn: "Stable routes", status: "implemented readiness", risk: "medium" },
  { stage: 18, name: "Launch/Growth Operations", dependsOn: "Stage 17", status: "not provided", risk: "medium" },
  { stage: 19, name: "Future AI Teacher Readiness", dependsOn: "Stages 8-17", status: "implemented readiness only", risk: "high" }
] as const;

export const acceptanceMatrix = dependencyMap.map((item) => ({ ...item, owner: item.stage >= 12 ? "ops/admin" : "product/engineering", acceptance: item.status.includes("implemented") ? "page/API/schema scaffold exists and build passes" : "pack required", testCommand: item.stage === 13 ? "npm.cmd run qa:smoke" : "npm.cmd run build" }));

export const riskRegister = [
  { risk: "large dataset import performance", severity: "high", likelihood: "medium", mitigation: "worker queue, checkpoint/resume, staging validation", owner: "content_ops", status: "open" },
  { risk: "scoring estimate accuracy", severity: "high", likelihood: "medium", mitigation: "teacher calibration, MLOps gold sets, clear estimated wording", owner: "scoring", status: "monitor" },
  { risk: "payment webhook errors", severity: "critical", likelihood: "medium", mitigation: "signature verification, idempotency, retry dashboard", owner: "billing", status: "open" },
  { risk: "private audio exposure", severity: "critical", likelihood: "low", mitigation: "signed URLs only and no private cache", owner: "security", status: "open" },
  { risk: "draft content leak", severity: "critical", likelihood: "low", mitigation: "published-only APIs and QA tests", owner: "content_ops", status: "monitor" },
  { risk: "weak mobile performance", severity: "medium", likelihood: "medium", mitigation: "PWA/mobile QA/performance metrics", owner: "frontend", status: "monitor" },
  { risk: "backup restore not tested", severity: "critical", likelihood: "medium", mitigation: "launch gate requires restore drill", owner: "devops", status: "open" }
] as const;

export const releaseMilestones = [
  { milestone: "Local integrated readiness pass", date: "2026-05-06", status: "complete", gate: "build passes" },
  { milestone: "Staging readiness", date: "TBD", status: "planned", gate: "env valid, db/storage configured, smoke tests pass" },
  { milestone: "Content launch set", date: "TBD", status: "planned", gate: "QA/compliance approved and published" },
  { milestone: "Production launch", date: "TBD", status: "planned", gate: "backup, restore, monitoring, domain, payment, support ready" },
  { milestone: "Future AI Teacher decision", date: "future", status: "blocked_by_flag", gate: "explicit future stage and safety review" }
] as const;

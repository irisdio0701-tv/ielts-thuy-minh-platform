export type AdvancedStageStatus = "ready_scaffold" | "planned" | "feature_flagged" | "blocked_until_volume" | "future_only";
export type AdvancedRisk = "low" | "medium" | "high" | "critical";

export const advancedStages = [
  { stage: 21, title: "Architecture Consolidation + Technical Debt Cleanup", priority: "Critical after MVP", status: "ready_scaffold", risk: "high", category: "foundation", route: "/admin/advanced/architecture", modules: ["module boundary audit", "shared component cleanup", "API consistency", "feature flag cleanup", "performance baseline"], guardrail: "Do not add new product features during cleanup." },
  { stage: 22, title: "Multi-Tenant Academy / Branch System", priority: "High if multiple teachers/branches", status: "ready_scaffold", risk: "critical", category: "academy", route: "/admin/academy", modules: ["organisations", "branches", "tenant users", "tenant content", "tenant analytics"], guardrail: "Existing single-tenant IELTS THÙY MINH academy remains default." },
  { stage: 23, title: "Course / Cohort Management", priority: "High", status: "ready_scaffold", risk: "high", category: "academy", route: "/admin/courses", modules: ["courses", "cohorts", "syllabus", "enrolment", "cohort progress"], guardrail: "Teacher/admin permissions required." },
  { stage: 24, title: "Teacher Scheduling + Booking System", priority: "High for paid teacher model", status: "ready_scaffold", risk: "high", category: "academy", route: "/booking", modules: ["teacher availability", "student booking", "time zones", "reschedule", "session notes"], guardrail: "Booking changes write audit logs." },
  { stage: 25, title: "Live Class / Webinar Module", priority: "Medium-High", status: "planned", risk: "medium", category: "academy", route: "/classes", modules: ["live events", "registration", "attendance", "recording links", "replay library"], guardrail: "Do not expose private class recordings publicly." },
  { stage: 26, title: "Homework / Assignment System", priority: "High", status: "ready_scaffold", risk: "medium", category: "academy", route: "/assignments", modules: ["assignment creation", "due dates", "question sets", "submissions", "reminders"], guardrail: "Student sees own assignments only." },
  { stage: 27, title: "Adaptive Learning Engine V2", priority: "High after enough data", status: "blocked_until_volume", risk: "high", category: "learning_engine", route: "/admin/adaptive-v2", modules: ["adaptive difficulty", "mastery model", "fatigue control", "exposure control", "review intervals"], guardrail: "Explainable recommendations only; AI Teacher support remains credential-gated." },
  { stage: 28, title: "Psychometric Item Calibration", priority: "Advanced after student volume", status: "blocked_until_volume", risk: "high", category: "analytics", route: "/admin/psychometrics", modules: ["real difficulty", "discrimination index", "bad item detection", "distractor analysis", "difficulty drift"], guardrail: "Create admin flags; do not auto-change labels." },
  { stage: 29, title: "Advanced Mock Test Simulator", priority: "High", status: "ready_scaffold", risk: "medium", category: "learning_lab", route: "/mock-test/advanced", modules: ["full mock builder", "timed sections", "answer sheet", "strict mode", "mock review"], guardrail: "IELTS-style practice only; not official test." },
  { stage: 30, title: "Writing Studio Pro", priority: "High", status: "ready_scaffold", risk: "medium", category: "learning_lab", route: "/writing-studio", modules: ["essay planner", "idea bank", "outline builder", "draft versions", "teacher overlay"], guardrail: "Estimated IELTS-style Band wording only." },
  { stage: 31, title: "Speaking Lab Pro", priority: "High", status: "ready_scaffold", risk: "medium", category: "learning_lab", route: "/speaking-lab", modules: ["shadowing", "fluency timer", "Part 2 trainer", "pronunciation cards", "replay comparison"], guardrail: "Core drills must work without AI; AI Teacher support stays credential-gated." },
  { stage: 32, title: "Reading Strategy Lab", priority: "Medium-High", status: "ready_scaffold", risk: "medium", category: "learning_lab", route: "/reading-lab", modules: ["skimming", "scanning", "paraphrase match", "T/F/NG logic", "evidence hunt"], guardrail: "Published practice content only." },
  { stage: 33, title: "Listening Drill Lab", priority: "Medium-High", status: "ready_scaffold", risk: "medium", category: "learning_lab", route: "/listening-lab", modules: ["spelling", "numbers/dates", "map directions", "distractors", "dictation"], guardrail: "Transcript/audio access must respect licensing." },
  { stage: 34, title: "Grammar Academy", priority: "Medium", status: "ready_scaffold", risk: "low", category: "learning_lab", route: "/grammar-academy", modules: ["grammar topics", "error-linked lessons", "quizzes", "mastery", "repair drills"], guardrail: "Lessons linked to real learner errors." },
  { stage: 35, title: "Advanced Vocabulary Knowledge Graph", priority: "Medium-High", status: "ready_scaffold", risk: "medium", category: "learning_lab", route: "/vocabulary/knowledge-graph", modules: ["word graph", "word families", "collocations", "topic clusters", "misuse detection"], guardrail: "Reviewed vocab only becomes student-visible." },
  { stage: 36, title: "Student Portfolio + Evidence Report", priority: "Medium", status: "ready_scaffold", risk: "medium", category: "evidence", route: "/portfolio", modules: ["portfolio", "best writing", "speaking recordings", "feedback archive", "shareable report"], guardrail: "Private artifacts require signed URLs." },
  { stage: 37, title: "Certificate of Completion System", priority: "Medium / business", status: "ready_scaffold", risk: "high", category: "evidence", route: "/certificates", modules: ["templates", "completion rules", "verification", "QR", "issue/revoke"], guardrail: "Certificates never claim official IELTS score." },
  { stage: 38, title: "Community + Peer Review", priority: "Optional engagement", status: "planned", risk: "high", category: "community", route: "/community", modules: ["boards", "peer feedback", "partners", "moderation", "abuse reports"], guardrail: "Moderation and abuse reporting required before broad launch." },
  { stage: 39, title: "Gamification + Motivation System", priority: "Medium", status: "ready_scaffold", risk: "medium", category: "engagement", route: "/quests", modules: ["XP", "levels", "streaks", "badges", "missions", "anti-cheat"], guardrail: "Motivational, not childish; anti-cheat enabled." },
  { stage: 40, title: "Controlled AI Teacher Readiness", priority: "Credential-gated", status: "feature_flagged", risk: "critical", category: "ai_future", route: "/admin/advanced/ai-beta", modules: ["feature flag", "approved retrieval", "student context", "guardrails", "teacher escalation"], guardrail: "Production AI remains disabled until credentials, rate limits, audit logging, and admin approval are verified." },
  { stage: 41, title: "AI Examiner Simulation Mode", priority: "Future / high value", status: "feature_flagged", risk: "critical", category: "ai_future", route: "/admin/advanced/examiner-simulation", modules: ["speaking simulation", "writing review", "timed interview", "confidence warning", "teacher review option"], guardrail: "Clearly non-official; Estimated IELTS-style feedback only." },
  { stage: 42, title: "Academic Integrity + Anti-Cheating", priority: "Medium if certificates/courses used", status: "ready_scaffold", risk: "high", category: "governance", route: "/admin/integrity", modules: ["plagiarism hooks", "template detector", "copy-paste tracking", "timing signals", "admin flags"], guardrail: "Use flags and human review, not automatic punishment." },
  { stage: 43, title: "Data Warehouse + BI Layer", priority: "Advanced after launch", status: "planned", risk: "high", category: "data", route: "/admin/bi", modules: ["warehouse schema", "ETL", "fact tables", "dimensions", "retention", "revenue analytics"], guardrail: "Do not export private data without consent and anonymisation." },
  { stage: 44, title: "Advanced Data Privacy + Consent Center", priority: "High before real training data", status: "ready_scaffold", risk: "critical", category: "privacy", route: "/privacy/consent", modules: ["consent center", "training consent", "audio retention", "data export", "delete request", "audit"], guardrail: "Consent checked before dataset export." },
  { stage: 45, title: "External Integrations + API Platform", priority: "Business expansion", status: "ready_scaffold", risk: "high", category: "integrations", route: "/admin/integrations", modules: ["API keys", "webhooks", "LMS export", "CRM sync", "partner API", "rate limits"], guardrail: "Protect student privacy and rate-limit partners." },
  { stage: 46, title: "Native Mobile App Readiness", priority: "Future after PWA", status: "planned", risk: "medium", category: "mobile", route: "/admin/native-mobile", modules: ["mobile API contracts", "push readiness", "offline sync", "audio recorder compatibility", "token auth"], guardrail: "Do not build native app yet." },
  { stage: 47, title: "Teacher Marketplace / Tutor Economy", priority: "Optional business expansion", status: "planned", risk: "critical", category: "marketplace", route: "/admin/marketplace", modules: ["teacher profiles", "verification", "service listings", "booking", "quality monitoring", "payout readiness"], guardrail: "Teacher approval and quality control stay strict." },
  { stage: 48, title: "Franchise / Partner Centre Portal", priority: "Business expansion", status: "planned", risk: "critical", category: "partner", route: "/admin/partners", modules: ["partner centres", "centre admin", "cohorts", "reports", "brand settings", "quality oversight"], guardrail: "IELTS THÙY MINH controls core content, scoring, and compliance." },
  { stage: 49, title: "Internationalisation + Localisation", priority: "Medium for global expansion", status: "ready_scaffold", risk: "medium", category: "localisation", route: "/admin/localisation", modules: ["i18n framework", "Vietnamese/English UI", "translation files", "locale formatting", "translation QA"], guardrail: "No unsafe score wording in any locale." },
  { stage: 50, title: "Enterprise Governance + Long-Term Scale", priority: "Final advanced stage", status: "ready_scaffold", risk: "critical", category: "governance", route: "/admin/enterprise", modules: ["governance dashboard", "policies", "data retention", "SLA/SLO", "cost monitoring", "incident management"], guardrail: "Enterprise operations require policy and audit readiness." }
] as const;

export const advancedFeatureFlags = [
  { key: "multi_tenant_enabled", enabled: false, stage: 22, note: "Scaffold ready; keep IELTS THÙY MINH single-tenant default until migration tested." },
  { key: "cohorts_enabled", enabled: true, stage: 23, note: "Demo cohort surfaces enabled." },
  { key: "booking_enabled", enabled: true, stage: 24, note: "Booking scaffold enabled without calendar provider." },
  { key: "live_classes_enabled", enabled: false, stage: 25, note: "Requires video/webinar provider." },
  { key: "adaptive_v2_enabled", enabled: false, stage: 27, note: "Requires enough attempt data and QA." },
  { key: "psychometrics_enabled", enabled: false, stage: 28, note: "Requires student volume." },
  { key: "community_enabled", enabled: false, stage: 38, note: "Requires moderation workflow." },
  { key: "AI_TEACHER_ENABLED", enabled: false, stage: 40, note: "Controlled AI Teacher remains off until production credentials, rate limits, and audit logging are verified." },
  { key: "ai_examiner_simulation_enabled", enabled: false, stage: 41, note: "Future non-official simulation only." },
  { key: "partner_api_enabled", enabled: false, stage: 45, note: "API keys/rate limits first." },
  { key: "teacher_marketplace_enabled", enabled: false, stage: 47, note: "Requires payout/legal/quality controls." }
] as const;

export const academyDemo = {
  organisations: [{ id: "org_q3", name: "IELTS THÙY MINH Academy", defaultTenant: true, branches: 2, students: 184, teachers: 8 }],
  branches: [{ id: "branch_adelaide", name: "Adelaide Online", timezone: "Australia/Adelaide", status: "active" }, { id: "branch_vietnam", name: "Vietnam Evening Cohorts", timezone: "Asia/Ho_Chi_Minh", status: "planned" }],
  courses: [{ id: "course_ielts_8_week", title: "8-week IELTS Sprint", weeks: 8, cohorts: 3, status: "draft_for_admin_review" }],
  cohorts: [{ id: "cohort_may_2026", name: "May 2026 Band 6.5 to 7", enrolled: 24, teacher: "teacher_demo", progress: 42 }],
  bookings: [{ id: "booking_001", teacher: "teacher_demo", student: "student_demo_001", type: "Writing review consult", status: "confirmed", startsAt: "2026-05-08T18:00:00+09:30" }],
  assignments: [{ id: "assignment_001", title: "T/F/NG recovery set", dueDate: "2026-05-10", completion: 63, lateFlags: 2 }]
};

export const learningLabDemo = [
  { route: "/mock-test/advanced", title: "Advanced Mock Test Simulator", status: "strict/relaxed modes scaffolded", metrics: ["4 sections", "answer sheet", "review mode"] },
  { route: "/writing-studio", title: "Writing Studio Pro", status: "planner and version workflow scaffolded", metrics: ["idea bank", "outline", "teacher overlay"] },
  { route: "/speaking-lab", title: "Speaking Lab Pro", status: "fluency and drill scaffolded", metrics: ["Part 2 timer", "shadowing", "replay comparison"] },
  { route: "/reading-lab", title: "Reading Strategy Lab", status: "strategy drills scaffolded", metrics: ["skimming", "paraphrase", "evidence hunt"] },
  { route: "/listening-lab", title: "Listening Drill Lab", status: "targeted drills scaffolded", metrics: ["spelling", "numbers", "distractors"] },
  { route: "/grammar-academy", title: "Grammar Academy", status: "error-linked grammar scaffolded", metrics: ["quizzes", "mastery", "repair drills"] },
  { route: "/vocabulary/knowledge-graph", title: "Vocabulary Knowledge Graph", status: "graph scaffolded", metrics: ["topics", "collocations", "word families"] }
] as const;

export const evidenceDemo = {
  portfolioArtifacts: [{ type: "writing", title: "Best Task 2 essay", privacy: "student_private" }, { type: "speaking", title: "Part 2 recording sample", privacy: "signed_url_required" }, { type: "teacher_feedback", title: "Teacher review archive", privacy: "student_private" }],
  certificates: [{ id: "cert_demo_001", title: "IELTS THÙY MINH Course Completion", status: "draft", claim: "completion_only_not_official_score", verificationUrl: "/certificates/verify/cert_demo_001" }],
  gamification: { xp: 2480, level: 7, streak: 12, activeQuests: 3, antiCheat: "enabled" },
  community: { status: "moderation_required_before_launch", boards: 4, abuseReportsOpen: 0 }
};

export const enterpriseDemo = {
  integrityFlags: [{ id: "integrity_001", type: "template_reuse", severity: "medium", status: "human_review" }],
  warehouseFacts: [{ fact: "student_attempts", grain: "attempt", status: "planned" }, { fact: "billing_revenue", grain: "transaction", status: "planned" }, { fact: "content_roi", grain: "content_item", status: "planned" }],
  consentCenter: { trainingConsent: false, audioRetentionDays: 90, exportRequestStatus: "available", deleteRequestStatus: "available", history: 3 },
  integrations: [{ name: "Partner API", status: "feature_flagged" }, { name: "LMS export", status: "documented" }, { name: "CRM sync", status: "documented" }],
  localisation: { defaultLocale: "en", supportedLocales: ["en", "vi"], translationQaRequired: true },
  governance: { slo: "99.5% target future", incidentsOpen: 0, costMonitoring: "planned", auditReadiness: "policy_ready" }
};

export function advancedStageCounts() {
  return advancedStages.reduce((acc, stage) => {
    acc.total += 1;
    acc[stage.status] = (acc[stage.status] ?? 0) + 1;
    if (stage.risk === "critical") acc.critical += 1;
    return acc;
  }, { total: 0, critical: 0 } as Record<string, number>);
}

export function canEnableAdvancedStage(stageNumber: number) {
  const stage = advancedStages.find((item) => item.stage === stageNumber);
  if (!stage) return { allowed: false, reason: "Unknown stage." };
  const status = stage.status as AdvancedStageStatus;
  if (stage.stage === 40) return { allowed: false, reason: "Controlled AI Teacher Beta requires explicit future approval and AI_TEACHER_ENABLED=true." };
  if (status === "blocked_until_volume") return { allowed: false, reason: "This stage requires more real student attempt volume and QA." };
  if (status === "future_only") return { allowed: false, reason: "Future-only stage; keep disabled." };
  return { allowed: true, reason: "Workflow can be enabled after permissions, audit logs, and QA sign-off." };
}


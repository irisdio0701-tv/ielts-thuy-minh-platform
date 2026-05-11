import { test, expect, type BrowserContext } from "@playwright/test";
import { createHmac } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PrismaClient } from "@prisma/client";

function loadDotEnv() {
  const envPath = join(process.cwd(), ".env");
  try {
    const content = readFileSync(envPath, "utf8");
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
      const index = trimmed.indexOf("=");
      const key = trimmed.slice(0, index).trim();
      const value = trimmed.slice(index + 1).trim().replace(/^['"]|['"]$/g, "");
      if (key && process.env[key] === undefined) process.env[key] = value;
    }
  } catch {
    // Playwright will surface DB errors if .env is genuinely unavailable.
  }
}

loadDotEnv();

let prisma: PrismaClient;
let fixture: {
  studentId: string;
  teacherId: string;
  adminId: string;
  mockTestId: string;
  sessionId: string;
  speakingSubmissionId: string;
};

test.describe.configure({ mode: "serial" });

function modulesJson() {
  return JSON.stringify({
    modules: {
      listening: { status: "listening_in_progress", startedAt: new Date().toISOString() },
      reading: { status: "not_started" },
      writing: { status: "not_started" },
      speaking: { status: "not_started" },
    },
    moduleOrder: ["listening", "reading", "writing", "speaking"],
  });
}

async function setSessionCookie(context: BrowserContext, userId: string, role: "student" | "teacher" | "admin") {
  const token = createTestSignedSession({ userId, role });
  await context.addCookies([
    {
      name: "platform_signed_session",
      value: token,
      domain: "127.0.0.1",
      path: "/",
      httpOnly: true,
      sameSite: "Lax",
      expires: Math.floor(Date.now() / 1000) + 60 * 60,
    },
  ]);
}

function isPlaceholderSecret(value: string | undefined | null) {
  if (!value) return true;
  const normalized = value.trim().toLowerCase();
  return normalized.length < 24 || normalized.includes("replace-with") || normalized.includes("change-me") || normalized.includes("placeholder");
}

function createTestSignedSession(input: { userId: string; role: "student" | "teacher" | "admin" }) {
  const configuredSecret = process.env.AUTH_SECRET || process.env.SESSION_SECRET || process.env.JWT_SECRET;
  const secret = isPlaceholderSecret(configuredSecret)
    ? "development-only-signed-session-secret-do-not-use-in-production"
    : configuredSecret as string;
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    userId: input.userId,
    role: input.role,
    issuedAt: now,
    expiresAt: now + 60 * 60,
  };
  const payloadSegment = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", secret).update(payloadSegment).digest("base64url");
  return `${payloadSegment}.${signature}`;
}

test.beforeAll(async () => {
  prisma = new PrismaClient();
  const suffix = Date.now();
  const [student, teacher, admin] = await Promise.all([
    prisma.user.create({ data: { email: `e2e-student-${suffix}@example.test`, name: "E2E Student", role: "student" } }),
    prisma.user.create({ data: { email: `e2e-teacher-${suffix}@example.test`, name: "E2E Teacher", role: "teacher" } }),
    prisma.user.create({ data: { email: `e2e-admin-${suffix}@example.test`, name: "E2E Admin", role: "admin" } }),
  ]);
  const mock = await prisma.prodMockTest.create({
    data: { title: `E2E Mock Exam ${suffix}`, testType: "academic", status: "published" },
  });
  await prisma.prodMockTestSection.createMany({
    data: [
      { mockTestId: mock.id, skill: "listening", title: "Listening", timeLimitMinutes: 30, sortOrder: 1, settingsJson: JSON.stringify({ audioStatus: "approved", audioUrl: "/audio/e2e.mp3", transcript: "E2E listening script." }) },
      { mockTestId: mock.id, skill: "reading", title: "Reading", timeLimitMinutes: 60, sortOrder: 2 },
      { mockTestId: mock.id, skill: "writing", title: "Writing", timeLimitMinutes: 60, sortOrder: 3 },
      { mockTestId: mock.id, skill: "speaking", title: "Speaking", timeLimitMinutes: 15, sortOrder: 4 },
    ],
  });
  const session = await prisma.prodTestSession.create({
    data: {
      studentId: student.id,
      mockTestId: mock.id,
      status: "listening_in_progress",
      currentSection: "listening",
      timeRemaining: 1800,
      metadataJson: modulesJson(),
    },
  });
  const speakingSubmission = await prisma.prodSpeakingSubmission.create({
    data: {
      studentId: student.id,
      questionId: "e2e-speaking-storage-question",
      transcript: "E2E text fallback for storage gate.",
      duration: 0,
      feedbackSummary: "Teacher review pending.",
      strengthsJson: "[]",
      weaknessesJson: "[]",
      improvementPlanJson: "[]",
      scoredBy: "teacher_pending",
      reviewStatus: "pending",
    },
  });
  fixture = { studentId: student.id, teacherId: teacher.id, adminId: admin.id, mockTestId: mock.id, sessionId: session.id, speakingSubmissionId: speakingSubmission.id };
});

test.afterAll(async () => {
  if (!prisma || !fixture) return;
  await prisma.prodAuditLog.deleteMany({ where: { entityId: fixture.sessionId } });
  await prisma.prodFileAsset.deleteMany({ where: { uploadedBy: fixture.studentId, assetType: "speaking_audio" } });
  await prisma.prodSpeakingSubmission.deleteMany({ where: { id: fixture.speakingSubmissionId } });
  await prisma.prodStudentAnswer.deleteMany({ where: { sessionId: fixture.sessionId } });
  await prisma.prodTestSession.deleteMany({ where: { id: fixture.sessionId } });
  await prisma.prodMockTestSection.deleteMany({ where: { mockTestId: fixture.mockTestId } });
  await prisma.prodMockTest.deleteMany({ where: { id: fixture.mockTestId } });
  await prisma.user.deleteMany({ where: { id: { in: [fixture.studentId, fixture.teacherId, fixture.adminId] } } });
  await prisma.$disconnect();
});

test("learner pages do not expose sensitive review fields before submit", async ({ page, context }) => {
  await setSessionCookie(context, fixture.studentId, "student");
  await page.goto(`/mock-test/session/${fixture.sessionId}`);
  const body = await page.locator("body").innerText();
  for (const forbidden of ["answerKey", "correctAnswer", "isCorrect", "scoreAwarded", "modelAnswer", "sampleAnswer", "teacherPrivateNotes"]) {
    expect(body).not.toContain(forbidden);
  }
});

test("mock exam room gates modules and unlocks final review only after completion", async ({ page, context }) => {
  await setSessionCookie(context, fixture.studentId, "student");
  await page.goto(`/mock-test/session/${fixture.sessionId}`);
  await expect(page.getByTestId("mock-exam-room-shell")).toBeVisible();
  await expect(page.getByText("Listening → Reading → Writing → Speaking → Review")).toBeVisible();
  await expect(page.getByTestId("mock-module-step-listening")).toContainText("Unlocked");
  await expect(page.getByTestId("mock-module-step-reading")).toContainText("Locked");
  await expect(page.getByTestId("mock-module-step-writing")).toContainText("Locked");
  await expect(page.getByTestId("mock-module-step-speaking")).toContainText("Locked");

  await page.goto(`/mock-test/session/${fixture.sessionId}/report`);
  await expect(page.getByText("Mock review locked")).toBeVisible();
  await page.goto(`/mock-test/session/${fixture.sessionId}`);

  page.on("dialog", (dialog) => dialog.accept());
  await page.getByTestId("submit-module-button").click();
  await expect(page.getByTestId("mock-module-step-reading")).toContainText("Unlocked");
  await page.getByTestId("submit-module-button").click();
  await expect(page.getByTestId("mock-module-step-writing")).toContainText("Unlocked");
  await page.getByTestId("submit-module-button").click();
  await expect(page.getByTestId("mock-module-step-speaking")).toContainText("Unlocked");
  await page.getByTestId("submit-module-button").click();
  await expect(page).toHaveURL(new RegExp(`/mock-test/session/${fixture.sessionId}/report`));
  await expect(page.getByText("IELTS-style practice score report")).toBeVisible();
  await expect(page.getByText("Writing and Speaking scores are never fabricated.")).toBeVisible();
});

test("teacher/admin routes are role guarded and admin audio dashboard exposes production filters", async ({ page, context }) => {
  await setSessionCookie(context, fixture.studentId, "student");
  await page.goto("/teacher/review-queue");
  await expect(page.getByText("Teacher review queue is restricted.")).toBeVisible();

  await context.clearCookies();
  await setSessionCookie(context, fixture.teacherId, "teacher");
  await page.goto("/teacher/review-queue");
  await expect(page.getByRole("heading", { name: /Prioritised teacher review/i })).toBeVisible();

  await context.clearCookies();
  await setSessionCookie(context, fixture.adminId, "admin");
  await page.goto("/admin/listening-audio");
  await expect(page.getByTestId("admin-audio-dashboard")).toBeVisible();
  await expect(page.getByTestId("admin-audio-filters")).toBeVisible();
  await expect(page.getByLabel("Audio status filter")).toBeVisible();
  await expect(page.getByLabel("Learner-ready filter")).toBeVisible();
});

test("student cannot access admin audio dashboard", async ({ page, context }) => {
  await setSessionCookie(context, fixture.studentId, "student");
  await page.goto("/admin/listening-audio");
  await expect(page.getByTestId("admin-audio-dashboard")).toHaveCount(0);
});

test("student cannot access admin production readiness diagnostics", async ({ page, context }) => {
  await setSessionCookie(context, fixture.studentId, "student");
  await page.goto("/admin/production-readiness");
  await expect(page.getByText("Production readiness is restricted.")).toBeVisible();
  await expect(page.getByText("Environment variable checklist")).toHaveCount(0);
});

test("student cannot access admin monitoring diagnostics", async ({ page, context }) => {
  await setSessionCookie(context, fixture.studentId, "student");
  await page.goto("/admin/monitoring");
  await expect(page.getByText("Monitoring is restricted.")).toBeVisible();
  await expect(page.getByText("Audit-event and observability readiness")).toHaveCount(0);
});

test("admin production readiness page shows local beta production semantics", async ({ page, context }) => {
  await setSessionCookie(context, fixture.adminId, "admin");
  await page.goto("/admin/production-readiness");
  await expect(page.getByRole("heading", { name: "Deployment readiness checklist" })).toBeVisible();
  await expect(page.getByText("Local checks", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Beta readiness", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Production readiness", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Local checks passing is not the same as production readiness.")).toBeVisible();
});

test("admin monitoring page exposes event coverage without secrets", async ({ page, context }) => {
  await setSessionCookie(context, fixture.adminId, "admin");
  await page.goto("/admin/monitoring");
  await expect(page.getByRole("heading", { name: "Audit-event and observability readiness" })).toBeVisible();
  await expect(page.getByText("Required events")).toBeVisible();
  await expect(page.getByText("External sink")).toBeVisible();
  const body = await page.locator("body").innerText();
  expect(body).not.toContain("S3_SECRET_ACCESS_KEY");
  expect(body).not.toContain("OPENAI_API_KEY");
});

test("admin storage readiness page shows signed upload architecture and fallback status", async ({ page, context }) => {
  await setSessionCookie(context, fixture.adminId, "admin");
  await page.goto("/admin/storage");
  await expect(page.getByRole("heading", { name: /Production Asset Storage|Storage readiness/i })).toBeVisible();
  const body = await page.locator("body").innerText();
  expect(body).toMatch(/signed|upload|fallback/i);
  expect(body).not.toContain("fake upload");
});

test("admin content audit page uses lightweight report previews", async ({ page, context }) => {
  await setSessionCookie(context, fixture.adminId, "admin");
  await page.goto("/admin/content-audit");
  await expect(page.getByRole("heading", { name: "IELTS-style content safety center" })).toBeVisible();
  await expect(page.getByText("too large to load during page render")).toBeVisible();
  const body = await page.locator("body").innerText();
  expect(body).not.toContain("question-audit.json");
  expect(body).not.toContain("question-audit.csv");
});

test("teacher review queue exposes production filters", async ({ page, context }) => {
  await setSessionCookie(context, fixture.teacherId, "teacher");
  await page.goto("/teacher/review-queue?skill=writing&status=pending");
  await expect(page.getByRole("heading", { name: /Prioritised teacher review/i })).toBeVisible();
  await expect(page.getByLabel("Skill filter")).toBeVisible();
  await expect(page.getByLabel("Status filter")).toBeVisible();
  await expect(page.getByPlaceholder("Student ID or name")).toBeVisible();
  await expect(page.getByRole("button", { name: "Filter queue" })).toBeVisible();
});

test("teacher review queue speaking filter preserves text fallback review path", async ({ page, context }) => {
  await setSessionCookie(context, fixture.teacherId, "teacher");
  await page.goto("/teacher/review-queue?skill=speaking&status=pending");
  await expect(page.getByRole("heading", { name: /Prioritised teacher review/i })).toBeVisible();
  await expect(page.getByLabel("Skill filter")).toBeVisible();
  const body = await page.locator("body").innerText();
  expect(body).toMatch(/Speaking|text fallback|teacher review/i);
});

test("admin mock tests page keeps staged and invalid mocks separated from learner readiness", async ({ page, context }) => {
  await setSessionCookie(context, fixture.adminId, "admin");
  await page.goto("/admin/mock-tests");
  await expect(page.getByRole("heading", { name: "Generated Academic Mock Tests" })).toBeVisible();
  const body = await page.locator("body").innerText();
  expect(body).toMatch(/learner|ready|draft|staged|blocked/i);
  expect(body).toContain("IELTS-style academic practice material. Not an official IELTS test.");
  expect(body).not.toContain("official IELTS mock");
  expect(body).not.toContain("official IELTS product");
});

test("admin audio dashboard filter views render without fake readiness", async ({ page, context }) => {
  test.setTimeout(120000);
  await setSessionCookie(context, fixture.adminId, "admin");
  for (const url of [
    "/admin/listening-audio?audioStatus=needs_review",
    "/admin/listening-audio?audioStatus=approved",
    "/admin/listening-audio?learnerReady=no",
  ]) {
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("admin-audio-dashboard")).toBeVisible();
    await expect(page.getByTestId("admin-audio-filters")).toBeVisible();
    await expect(page.getByLabel("Audio status filter")).toBeVisible();
    await expect(page.getByLabel("Learner-ready filter")).toBeVisible();
  }
});

test("speaking binary upload is safely blocked without storage and does not fake audio", async ({ page, context }) => {
  await setSessionCookie(context, fixture.studentId, "student");
  await page.goto(`/mock-test/session/${fixture.sessionId}`);
  const initUpload = await page.evaluate(async (submissionId) => {
    const response = await fetch("/api/speaking/audio/init-upload", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        submissionId,
        mimeType: "audio/webm",
        fileSizeBytes: 1024,
        filename: "e2e.webm",
      }),
    });
    const text = await response.text();
    return { status: response.status, text };
  }, fixture.speakingSubmissionId);
  expect(initUpload.status).toBe(503);
  expect(initUpload.text).toContain("STORAGE_NOT_CONFIGURED");
  expect(initUpload.text).not.toContain("fake");

  const result = await page.evaluate(async () => {
    const response = await fetch("/api/speaking/upload", {
      method: "POST",
      headers: { "content-type": "audio/webm" },
      body: "not-real-audio",
    });
    const text = await response.text();
    return { status: response.status, text };
  });
  expect(result.status).toBeGreaterThanOrEqual(400);
  expect(result.text).not.toContain("fake");
});

test("mock export learner-preview artifact does not leak answer keys or internal QA metadata", async () => {
  const exportPath = join(process.cwd(), "reports", "mock-generation", "exports", "learner-preview", "mock-test-001.json");
  expect(existsSync(exportPath)).toBeTruthy();
  const exported = readFileSync(exportPath, "utf8");
  const parsed = JSON.parse(exported);
  const forbiddenKeys = new Set([
    "answerKey",
    "correctAnswer",
    "correctAnswers",
    "isCorrect",
    "scoreAwarded",
    "normalizedAnswer",
    "explanation",
    "explanations",
    "transcript",
    "modelAnswer",
    "sampleAnswer",
    "qaStatus",
    "internalRubric",
    "scoringPrompt",
    "teacherPrivateNotes",
  ]);
  const leakedKeys: string[] = [];
  const scanKeys = (value: unknown, path = "$") => {
    if (Array.isArray(value)) {
      value.forEach((item, index) => scanKeys(item, `${path}[${index}]`));
      return;
    }
    if (value && typeof value === "object") {
      for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
        if (forbiddenKeys.has(key)) leakedKeys.push(`${path}.${key}`);
        scanKeys(nested, `${path}.${key}`);
      }
    }
  };
  scanKeys(parsed);
  expect(leakedKeys).toEqual([]);
});

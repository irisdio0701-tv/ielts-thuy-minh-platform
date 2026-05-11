import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { prisma } from "../src/lib/prisma";
import {
  validateMockTestForPublish,
  validateMockTestForStaging,
} from "../src/modules/mock-test/mockTestPublishValidator";
import { recordAuditEvent } from "../src/modules/ops/auditEvent";
import { buildAnswerKey } from "../src/modules/question-bank/answerKeySystem";
import { getQuestionById } from "../src/modules/question-bank/ieltsQuestionBank";

type ExportScope = "admin" | "learner-preview";
type ExportFormat = "all" | "json" | "markdown" | "csv" | "seed";
type ExportMode = "staged-academic" | "strict-academic" | "compatibility-practice";

type CliOptions = {
  mockId?: string;
  mode?: ExportMode;
  format: ExportFormat;
  scope: ExportScope;
  limit: number | "max";
};

type ExportQuestion = {
  questionId: string;
  sortOrder: number;
  type?: string;
  topic?: string;
  prompt?: string;
  answerKeyAvailable: boolean | "not_applicable" | "hidden_in_learner_preview";
  answerKey?: unknown;
  explanation?: string | null;
  qaStatus?: string | null;
};

type ExportSection = {
  id: string;
  skill: string;
  title: string;
  sortOrder: number;
  timeLimitMinutes: number | null;
  audioStatus?: string | null;
  audioUrlPresent?: boolean;
  answerKeyAvailability: string;
  qaStatus?: string | null;
  settings?: unknown;
  questions: ExportQuestion[];
};

type ExportMock = {
  exportedAt: string;
  scope: ExportScope;
  mockId: string;
  mockCode: string;
  title: string;
  mode: ExportMode;
  status: string;
  learnerVisible: boolean;
  publishAllowed: boolean;
  fullAcademicMock: boolean;
  validator?: unknown;
  blockers?: string[];
  warnings?: string[];
  sections: ExportSection[];
  listeningSections: ExportSection[];
  readingSections: ExportSection[];
  writingTasks: ExportSection[];
  speakingParts: ExportSection[];
  answerKeyAvailability: Record<string, string>;
  audioStatus: Record<string, unknown>;
  qaStatus?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

const EXPORT_ROOT = path.join(process.cwd(), "reports", "mock-generation", "exports");
const GENERATED_REPORTS = [
  path.join(process.cwd(), "reports", "mock-generation", "generated.json"),
  path.join(process.cwd(), "reports", "mock-generation", "staged-generated.json"),
];

const LEARNER_FORBIDDEN_KEYS = new Set([
  "answerKey",
  "correctAnswer",
  "correctAnswers",
  "acceptedAnswers",
  "accepted_answers",
  "explanation",
  "explanations",
  "transcript",
  "audioScript",
  "script",
  "modelAnswer",
  "sampleAnswer",
  "qaStatus",
  "validator",
  "verification",
  "internalRubric",
  "scoringPrompt",
  "teacherPrivateNotes",
]);

function parseArgs(argv = process.argv.slice(2)): CliOptions {
  const options: CliOptions = {
    format: "all",
    scope: "admin",
    limit: "max",
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    const [flag, inlineValue] = arg.includes("=") ? arg.split(/=(.*)/s, 2) : [arg, undefined];
    const value = inlineValue ?? argv[index + 1];

    if (flag === "--mockId") {
      options.mockId = value;
      if (!inlineValue) index += 1;
    } else if (flag === "--mode") {
      if (!["staged-academic", "strict-academic", "compatibility-practice"].includes(value)) {
        throw new Error(`Unsupported --mode ${value}`);
      }
      options.mode = value as ExportMode;
      if (!inlineValue) index += 1;
    } else if (flag === "--format") {
      if (!["json", "markdown", "csv", "seed", "all"].includes(value)) {
        throw new Error(`Unsupported --format ${value}`);
      }
      options.format = value as ExportFormat;
      if (!inlineValue) index += 1;
    } else if (flag === "--scope") {
      if (!["admin", "learner-preview"].includes(value)) {
        throw new Error(`Unsupported --scope ${value}`);
      }
      options.scope = value as ExportScope;
      if (!inlineValue) index += 1;
    } else if (flag === "--limit") {
      if (value === "max" || value === "all") {
        options.limit = "max";
        if (!inlineValue) index += 1;
        continue;
      }
      const parsedLimit = Number.parseInt(value, 10);
      if (!Number.isFinite(parsedLimit) || parsedLimit < 1) {
        throw new Error(`Unsupported --limit ${value}`);
      }
      options.limit = parsedLimit;
      if (!inlineValue) index += 1;
    } else if (flag === "--max" || flag === "--all") {
      options.limit = "max";
    }
  }

  return options;
}

function resolveTakeLimit(options: CliOptions, fallback?: number) {
  if (options.mockId) return 1;
  if (options.limit === "max") return fallback;
  return options.limit;
}

function parseJsonObject(value: unknown): Record<string, unknown> {
  if (!value) return {};
  if (typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  }
  return {};
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value : undefined;
}

function asBoolean(value: unknown, fallback = false): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function resolveMode(mock: { testType: string | null; status: string; metadataJson: unknown }): ExportMode {
  const metadata = parseJsonObject(mock.metadataJson);
  const explicitMode = asString(metadata.mode);
  if (explicitMode === "staged-academic" || explicitMode === "strict-academic") {
    return explicitMode;
  }
  if (
    asBoolean(metadata.ttsRenderRequired) ||
    asString(metadata.listeningAudioStatus) === "pending_tts" ||
    asString(metadata.readingStructure) === "staged_3_section_composite"
  ) {
    return "staged-academic";
  }
  if (mock.testType === "academic" || asString(metadata.mockTestCode)) {
    return "strict-academic";
  }
  return "compatibility-practice";
}

function resolveMockCode(mock: { id: string; metadataJson: unknown }, index: number): string {
  const metadata = parseJsonObject(mock.metadataJson);
  return (
    asString(metadata.mockTestCode) ??
    asString(metadata.code) ??
    `mock-test-${String(index + 1).padStart(3, "0")}`
  );
}

function hasGeneratedMarker(mock: { testType: string | null; createdBy: string | null; metadataJson: unknown }) {
  const metadata = parseJsonObject(mock.metadataJson);
  const mode = asString(metadata.mode);
  const code = asString(metadata.mockTestCode);
  const source = asString(metadata.source) ?? asString(metadata.generatedBy);
  return (
    mock.testType === "academic" ||
    mode === "staged-academic" ||
    mode === "strict-academic" ||
    Boolean(code) ||
    Boolean(source?.includes("mock"))
  );
}

function readReportMockIds(): Set<string> {
  const ids = new Set<string>();
  for (const reportPath of GENERATED_REPORTS) {
    if (!fs.existsSync(reportPath)) continue;
    try {
      const parsed = JSON.parse(fs.readFileSync(reportPath, "utf8"));
      const rows = Array.isArray(parsed) ? parsed : Array.isArray(parsed.results) ? parsed.results : [];
      for (const row of rows) {
        if (row && typeof row.mockId === "string") ids.add(row.mockId);
      }
    } catch {
      // Report parsing is best-effort. DB remains the source of truth.
    }
  }
  return ids;
}

function sanitizeForLearner(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((entry) => sanitizeForLearner(entry));
  if (!value || typeof value !== "object") return value;

  const output: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if (LEARNER_FORBIDDEN_KEYS.has(key)) continue;
    if (/answer\s*key/i.test(key) || /correct\s*answer/i.test(key)) continue;
    const safeKey =
      key === "answerKeyAvailability" || key === "answerKeyAvailable"
        ? "answerAvailabilityStatus"
        : key;
    output[safeKey] = sanitizeForLearner(child);
  }
  return output;
}

function csvEscape(value: unknown): string {
  const text = value == null ? "" : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function toCsv(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return "";
  const headers = Object.keys(rows[0]);
  return [
    headers.map(csvEscape).join(","),
    ...rows.map((row) => headers.map((header) => csvEscape(row[header])).join(",")),
  ].join("\n");
}

function objectHash(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex").slice(0, 12);
}

async function findMocks(options: CliOptions) {
  const reportMockIds = readReportMockIds();
  const reportIdList = [...reportMockIds];
  const useReportIds = !options.mockId && reportIdList.length > 0;

  const rows = await prisma.prodMockTest.findMany({
    where: options.mockId
      ? { id: options.mockId }
      : useReportIds
        ? { id: { in: reportIdList } }
        : {
          OR: [
            { testType: "academic" },
            { metadataJson: { contains: "mockTestCode" } },
            { metadataJson: { contains: "staged-academic" } },
            { metadataJson: { contains: "strict-academic" } },
          ],
        },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take: resolveTakeLimit(options, useReportIds ? reportIdList.length : undefined),
  });

  const filtered = rows.filter((mock) => {
    if (!options.mockId && !hasGeneratedMarker(mock) && !reportMockIds.has(mock.id)) return false;
    const mode = resolveMode(mock);
    if (options.mode && options.mode !== mode) return false;
    return mock.testType !== "speaking_module";
  });

  return options.limit === "max" ? filtered : filtered.slice(0, options.mockId ? 1 : options.limit);
}

async function buildQuestionMaps(questionIds: string[]) {
  const [speakingRows, writingRows] = await Promise.all([
    prisma.prodSpeakingQuestion.findMany({
      where: { id: { in: questionIds } },
      select: {
        id: true,
        part: true,
        questionPrompt: true,
        difficulty: true,
        reviewStatus: true,
      },
    }),
    prisma.prodWritingTask.findMany({
      where: { id: { in: questionIds } },
      select: {
        id: true,
        taskType: true,
        prompt: true,
        difficulty: true,
        reviewStatus: true,
      },
    }),
  ]);

  return {
    speaking: new Map(speakingRows.map((row) => [row.id, row])),
    writing: new Map(writingRows.map((row) => [row.id, row])),
  };
}

function getBankQuestion(questionId: string): any | null {
  try {
    return getQuestionById(questionId) as any;
  } catch {
    return null;
  }
}

function getAdminAnswerKey(bankQuestion: any | null): unknown {
  if (!bankQuestion) return undefined;
  try {
    return buildAnswerKey(bankQuestion as any);
  } catch {
    return undefined;
  }
}

function getQuestionPrompt(bankQuestion: any | null, fallback: { questionPrompt?: string | null; prompt?: string | null }) {
  return (
    asString(bankQuestion?.question) ??
    asString(bankQuestion?.prompt) ??
    asString(fallback.questionPrompt) ??
    asString(fallback.prompt)
  );
}

function getQuestionType(bankQuestion: any | null, fallbackType?: string | null) {
  return asString(bankQuestion?.questionType) ?? asString(bankQuestion?.type) ?? asString(fallbackType);
}

function getQuestionQaStatus(bankQuestion: any | null, fallbackStatus?: string | null) {
  return asString(bankQuestion?.qaStatus) ?? asString(bankQuestion?.status) ?? asString(fallbackStatus) ?? null;
}

function summarizeAnswerKeys(section: ExportSection): string {
  if (section.questions.length === 0) return "not_applicable";
  const applicable = section.questions.filter((question) => question.answerKeyAvailable !== "not_applicable");
  if (applicable.length === 0) return "not_applicable";
  const available = applicable.filter((question) => question.answerKeyAvailable === true).length;
  return `${available}/${applicable.length}`;
}

async function buildExportMock(mock: Awaited<ReturnType<typeof findMocks>>[number], index: number, scope: ExportScope): Promise<ExportMock> {
  const metadata = parseJsonObject(mock.metadataJson);
  const mode = resolveMode(mock);
  const mockCode = resolveMockCode(mock, index);

  const [sections, links, strictValidator, stagedValidator] = await Promise.all([
    prisma.prodMockTestSection.findMany({
      where: { mockTestId: mock.id },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    }),
    prisma.prodMockTestQuestion.findMany({
      where: { mockTestId: mock.id },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    }),
    validateMockTestForPublish(mock.id).catch((error) => ({ error: error instanceof Error ? error.message : String(error) })),
    validateMockTestForStaging(mock.id).catch((error) => ({ error: error instanceof Error ? error.message : String(error) })),
  ]);

  const questionIds = [...new Set(links.map((link) => link.questionId))];
  const maps = await buildQuestionMaps(questionIds);
  const linksBySection = new Map<string, typeof links>();
  for (const link of links) {
    const existing = linksBySection.get(link.sectionId) ?? [];
    existing.push(link);
    linksBySection.set(link.sectionId, existing);
  }

  const exportSections: ExportSection[] = sections.map((section) => {
    const settings = parseJsonObject(section.settingsJson);
    const sectionLinks = linksBySection.get(section.id) ?? [];
    const audioStatus =
      asString(settings.audioStatus) ??
      asString(settings.listeningAudioStatus) ??
      asString(metadata.listeningAudioStatus) ??
      null;
    const qaStatus =
      asString(settings.qaStatus) ??
      asString(settings.reviewStatus) ??
      asString(metadata.qaStatus) ??
      null;

    const questions: ExportQuestion[] = sectionLinks.map((link) => {
      const bankQuestion = getBankQuestion(link.questionId);
      const speaking = maps.speaking.get(link.questionId);
      const writing = maps.writing.get(link.questionId);
      const answerKey = getAdminAnswerKey(bankQuestion);
      const answerKeyAvailable = section.skill === "writing" || section.skill === "speaking" ? "not_applicable" : Boolean(answerKey);

      const baseQuestion: ExportQuestion = {
        questionId: link.questionId,
        sortOrder: link.sortOrder,
        type: getQuestionType(bankQuestion, speaking?.part ?? writing?.taskType),
        topic: asString(bankQuestion?.topic),
        prompt: getQuestionPrompt(bankQuestion, {
          questionPrompt: speaking?.questionPrompt,
          prompt: writing?.prompt,
        }),
        answerKeyAvailable: scope === "learner-preview" && answerKeyAvailable === true ? "hidden_in_learner_preview" : answerKeyAvailable,
      };

      if (scope === "admin") {
        baseQuestion.answerKey = answerKey;
        baseQuestion.explanation = asString(bankQuestion?.explanation) ?? null;
        baseQuestion.qaStatus = getQuestionQaStatus(bankQuestion, speaking?.reviewStatus ?? writing?.reviewStatus);
      }

      return baseQuestion;
    });

    const exportSection: ExportSection = {
      id: section.id,
      skill: section.skill,
      title: section.title,
      sortOrder: section.sortOrder,
      timeLimitMinutes: section.timeLimitMinutes,
      audioStatus,
      audioUrlPresent: Boolean(asString(settings.audioUrl) ?? asString(settings.audioPath)),
      answerKeyAvailability: "pending",
      questions,
    };
    exportSection.answerKeyAvailability = summarizeAnswerKeys(exportSection);

    if (scope === "admin") {
      exportSection.qaStatus = qaStatus;
      exportSection.settings = settings;
    }

    return scope === "learner-preview" ? (sanitizeForLearner(exportSection) as ExportSection) : exportSection;
  });

  const publishAllowed =
    Boolean((stagedValidator as any).publishAllowed) || Boolean((strictValidator as any).canPublish);
  const strictAcademicReady = Boolean((stagedValidator as any).strictAcademicReady);
  const fullAcademicMock = asBoolean(metadata.fullAcademicMock, strictAcademicReady);
  const blockers = [
    ...(((stagedValidator as any).blockers as string[] | undefined) ?? []),
    ...(((strictValidator as any).missing as string[] | undefined) ?? []),
  ];
  const warnings = [
    ...(((stagedValidator as any).warnings as string[] | undefined) ?? []),
    ...(((strictValidator as any).warnings as string[] | undefined) ?? []),
  ];

  const exportMock: ExportMock = {
    exportedAt: new Date().toISOString(),
    scope,
    mockId: mock.id,
    mockCode,
    title: mock.title,
    mode,
    status: mock.status,
    learnerVisible: asBoolean(metadata.learnerVisible, mock.status === "published"),
    publishAllowed,
    fullAcademicMock,
    sections: exportSections,
    listeningSections: exportSections.filter((section) => section.skill === "listening"),
    readingSections: exportSections.filter((section) => section.skill === "reading"),
    writingTasks: exportSections.filter((section) => section.skill === "writing"),
    speakingParts: exportSections.filter((section) => section.skill === "speaking"),
    answerKeyAvailability: Object.fromEntries(
      exportSections.map((section) => [section.title, section.answerKeyAvailability]),
    ),
    audioStatus: Object.fromEntries(
      exportSections
        .filter((section) => section.skill === "listening")
        .map((section) => [section.title, { status: section.audioStatus, audioUrlPresent: section.audioUrlPresent }]),
    ),
    createdAt: mock.createdAt.toISOString(),
    updatedAt: mock.updatedAt.toISOString(),
  };

  if (scope === "admin") {
    exportMock.validator = {
      publish: strictValidator,
      staged: stagedValidator,
    };
    exportMock.blockers = [...new Set(blockers)];
    exportMock.warnings = [...new Set(warnings)];
    exportMock.qaStatus = {
      mock: asString(metadata.qaStatus) ?? null,
      sections: Object.fromEntries(exportSections.map((section) => [section.title, section.qaStatus ?? null])),
    };
  }

  return scope === "learner-preview" ? (sanitizeForLearner(exportMock) as ExportMock) : exportMock;
}

function renderMarkdown(mock: ExportMock): string {
  const isLearnerPreview = mock.scope === "learner-preview";
  const lines = [
    `# ${mock.title}`,
    "",
    "IELTS-style academic practice material. Not an official IELTS test.",
    "",
    `- Mock code: ${mock.mockCode}`,
    `- Mode: ${mock.mode}`,
    `- Status: ${mock.status}`,
    `- Learner visible: ${mock.learnerVisible ? "yes" : "no"}`,
    `- Publish allowed: ${mock.publishAllowed ? "yes" : "no"}`,
    `- Full Academic mock: ${mock.fullAcademicMock ? "yes" : "no"}`,
  ];

  if (mock.scope === "admin") {
    lines.push(`- Blockers: ${mock.blockers?.length ? mock.blockers.join("; ") : "none"}`);
    lines.push(`- Warnings: ${mock.warnings?.length ? mock.warnings.join("; ") : "none"}`);
  }

  for (const section of mock.sections) {
    lines.push("");
    lines.push(`## ${section.skill.toUpperCase()} - ${section.title}`);
    lines.push(`- Questions/tasks: ${section.questions.length}`);
    lines.push(
      isLearnerPreview
        ? `- Answer availability status: ${(section as any).answerAvailabilityStatus ?? section.answerKeyAvailability ?? "hidden_in_learner_preview"}`
        : `- Answer key availability: ${section.answerKeyAvailability}`,
    );
    if (section.audioStatus) lines.push(`- Audio status: ${section.audioStatus}`);
    if (mock.scope === "admin") lines.push(`- QA status: ${section.qaStatus ?? "not recorded"}`);
    lines.push("");
    for (const question of section.questions) {
      lines.push(`### ${question.sortOrder}. ${question.questionId}`);
      if (question.type) lines.push(`- Type: ${question.type}`);
      if (question.prompt) lines.push(`- Prompt: ${question.prompt}`);
      lines.push(
        isLearnerPreview
          ? `- Answer availability status: ${(question as any).answerAvailabilityStatus ?? question.answerKeyAvailable ?? "hidden_in_learner_preview"}`
          : `- Answer key availability: ${question.answerKeyAvailable}`,
      );
      if (mock.scope === "admin" && question.answerKey) {
        lines.push(`- Answer key: ${JSON.stringify(question.answerKey)}`);
      }
      if (mock.scope === "admin" && question.explanation) {
        lines.push(`- Explanation: ${question.explanation}`);
      }
    }
  }

  return `${lines.join("\n")}\n`;
}

function renderCsv(mock: ExportMock): string {
  const isLearnerPreview = mock.scope === "learner-preview";
  const rows: Record<string, unknown>[] = [];
  for (const section of mock.sections) {
    for (const question of section.questions) {
      const row: Record<string, unknown> = {
        mockId: mock.mockId,
        mockCode: mock.mockCode,
        title: mock.title,
        mode: mock.mode,
        status: mock.status,
        learnerVisible: mock.learnerVisible,
        publishAllowed: mock.publishAllowed,
        sectionSkill: section.skill,
        sectionTitle: section.title,
        sectionSortOrder: section.sortOrder,
        questionId: question.questionId,
        questionSortOrder: question.sortOrder,
        questionType: question.type ?? "",
        prompt: question.prompt ?? "",
        audioStatus: section.audioStatus ?? "",
      };
      if (isLearnerPreview) {
        row.answerAvailabilityStatus =
          (question as any).answerAvailabilityStatus ?? question.answerKeyAvailable ?? "hidden_in_learner_preview";
      } else {
        row.answerKeyAvailability = question.answerKeyAvailable;
      }
      if (mock.scope === "admin") {
        row.qaStatus = question.qaStatus ?? section.qaStatus ?? "";
        row.answerKey = question.answerKey ? JSON.stringify(question.answerKey) : "";
        row.explanation = question.explanation ?? "";
        row.blockers = mock.blockers?.join("; ") ?? "";
      }
      rows.push(row);
    }
  }
  return `${toCsv(rows)}\n`;
}

function renderSeed(mock: ExportMock, index: number): string {
  const name = `mockTest${String(index + 1).padStart(3, "0")}`;
  return [
    "// Auto-generated mock export seed.",
    "// IELTS-style academic practice material. Not an official IELTS test.",
    "// Import code should preserve learner visibility and publish gates.",
    `export const ${name} = ${JSON.stringify(mock, null, 2)} as const;`,
    "",
    `export default ${name};`,
    "",
  ].join("\n");
}

function writeIfSelected(format: ExportFormat, selected: ExportFormat) {
  return format === "all" || format === selected;
}

async function run() {
  const options = parseArgs();
  await recordAuditEvent({
    eventType: "mock_export_started",
    actorRole: "system",
    entityType: "mock_export",
    status: "started",
    metadata: {
      scope: options.scope,
      format: options.format,
      mode: options.mode ?? "all",
      limit: options.limit,
      mockIdPresent: Boolean(options.mockId),
    },
  });
  try {
    const mocks = await findMocks(options);
    const scopeDir = path.join(EXPORT_ROOT, options.scope);
    fs.mkdirSync(scopeDir, { recursive: true });

    const exported: Array<{ mockId: string; mockCode: string; title: string; files: string[]; hash: string }> = [];

    for (let index = 0; index < mocks.length; index += 1) {
    const exportMock = await buildExportMock(mocks[index], index, options.scope);
    const fileStem = `mock-test-${String(index + 1).padStart(3, "0")}`;
    const files: string[] = [];

    if (writeIfSelected(options.format, "json")) {
      const filePath = path.join(scopeDir, `${fileStem}.json`);
      fs.writeFileSync(filePath, `${JSON.stringify(exportMock, null, 2)}\n`, "utf8");
      files.push(filePath);
    }
    if (writeIfSelected(options.format, "markdown")) {
      const filePath = path.join(scopeDir, `${fileStem}.md`);
      fs.writeFileSync(filePath, renderMarkdown(exportMock), "utf8");
      files.push(filePath);
    }
    if (writeIfSelected(options.format, "csv")) {
      const filePath = path.join(scopeDir, `${fileStem}.csv`);
      fs.writeFileSync(filePath, renderCsv(exportMock), "utf8");
      files.push(filePath);
    }
    if (writeIfSelected(options.format, "seed")) {
      const filePath = path.join(scopeDir, `${fileStem}-seed.ts`);
      fs.writeFileSync(filePath, renderSeed(exportMock, index), "utf8");
      files.push(filePath);
    }

    exported.push({
      mockId: exportMock.mockId,
      mockCode: exportMock.mockCode,
      title: exportMock.title,
      files,
      hash: objectHash(exportMock),
    });
    }

    const summary = {
    exportedAt: new Date().toISOString(),
    scope: options.scope,
    format: options.format,
    mode: options.mode ?? "all",
    mockId: options.mockId ?? null,
    limit: options.limit,
    exportDirectory: scopeDir,
    mockCount: exported.length,
    exported,
    };

    fs.writeFileSync(path.join(EXPORT_ROOT, "summary.json"), `${JSON.stringify(summary, null, 2)}\n`, "utf8");
    fs.writeFileSync(
    path.join(EXPORT_ROOT, "summary.md"),
    [
      "# Mock export summary",
      "",
      "IELTS-style academic practice material. Not an official IELTS test.",
      "",
      `- Scope: ${summary.scope}`,
      `- Format: ${summary.format}`,
      `- Mode: ${summary.mode}`,
      `- Mock count: ${summary.mockCount}`,
      `- Export directory: ${summary.exportDirectory}`,
      "",
      ...exported.map((row) => `- ${row.mockCode}: ${row.title} (${row.files.length} files)`),
      "",
    ].join("\n"),
    "utf8",
    );

    if (exported.length === 0) {
      fs.writeFileSync(
      path.join(EXPORT_ROOT, "no-mocks.md"),
      [
        "# No mock exports created",
        "",
        "No generated mock tests matched the requested export filters.",
        "",
        "No mock was published, learner visibility was not changed, and no audio or answer keys were fabricated.",
        "",
      ].join("\n"),
      "utf8",
      );
    }

    await recordAuditEvent({
      eventType: "mock_export_completed",
      actorRole: "system",
      entityType: "mock_export",
      status: "completed",
      metadata: {
        scope: options.scope,
        format: options.format,
        mode: options.mode ?? "all",
        limit: options.limit,
        mockCount: exported.length,
        exportDirectory: scopeDir,
      },
    });
    console.log(`Exported ${exported.length} mock test(s) to ${scopeDir}`);
  } catch (error) {
    await recordAuditEvent({
      eventType: "mock_export_failed",
      actorRole: "system",
      entityType: "mock_export",
      status: "failed",
      metadata: {
        scope: options.scope,
        format: options.format,
        mode: options.mode ?? "all",
        limit: options.limit,
      },
      errorMessage: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
}

run()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

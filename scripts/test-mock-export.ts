import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { prisma } from "../src/lib/prisma";

const EXPORT_ROOT = path.join(process.cwd(), "reports", "mock-generation", "exports");
const FORBIDDEN_LEARNER_KEYS = [
  "answerKey",
  "correctAnswer",
  "correctAnswers",
  "acceptedAnswers",
  "accepted_answers",
  "explanation",
  "explanations",
  "transcript",
  "audioScript",
  "modelAnswer",
  "sampleAnswer",
  "qaStatus",
  "validator",
  "verification",
  "internalRubric",
  "scoringPrompt",
  "teacherPrivateNotes",
];
const FORBIDDEN_LEARNER_FIELD_PATTERNS = [
  '"answerKey"',
  '"correctAnswer"',
  '"correctAnswers"',
  '"acceptedAnswers"',
  '"accepted_answers"',
  '"explanation"',
  '"explanations"',
  '"transcript"',
  '"audioScript"',
  '"modelAnswer"',
  '"sampleAnswer"',
  '"qaStatus"',
  '"validator"',
  '"verification"',
  '"internalRubric"',
  '"scoringPrompt"',
  '"teacherPrivateNotes"',
  "- Answer key:",
  "- Explanation:",
  "answerKey,",
  "correctAnswer,",
  "explanation,",
  "qaStatus,",
  "validator,",
];

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function runExport(args: string[]) {
  execFileSync(process.execPath, ["--import", "tsx", "scripts/mock-export.ts", ...args], {
    cwd: process.cwd(),
    stdio: "pipe",
    env: process.env,
  });
}

function readText(filePath: string) {
  assert(fs.existsSync(filePath), `Expected export file to exist: ${filePath}`);
  return fs.readFileSync(filePath, "utf8");
}

function assertNoForbiddenKeys(value: unknown, trail = "$") {
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    value.forEach((entry, index) => assertNoForbiddenKeys(entry, `${trail}[${index}]`));
    return;
  }
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    assert(!FORBIDDEN_LEARNER_KEYS.includes(key), `Learner preview export leaked forbidden key at ${trail}.${key}`);
    assertNoForbiddenKeys(child, `${trail}.${key}`);
  }
}

async function findExportableMock() {
  return prisma.prodMockTest.findFirst({
    where: {
      testType: { not: "speaking_module" },
      OR: [
        { testType: "academic" },
        { metadataJson: { contains: "mockTestCode" } },
        { metadataJson: { contains: "staged-academic" } },
        { metadataJson: { contains: "strict-academic" } },
      ],
    },
    orderBy: { createdAt: "asc" },
  });
}

async function main() {
  const mock = await findExportableMock();

  if (!mock) {
    runExport(["--limit", "1", "--scope", "admin"]);
    runExport(["--limit", "1", "--scope", "learner-preview"]);
    const summaryPath = path.join(EXPORT_ROOT, "summary.json");
    const noMockPath = path.join(EXPORT_ROOT, "no-mocks.md");
    const summary = JSON.parse(readText(summaryPath));
    assert(summary.mockCount === 0, "No-mock export summary should report mockCount 0");
    readText(noMockPath);
    console.log("Mock export tests passed with no exportable mock present");
    return;
  }

  const before = await prisma.prodMockTest.findUnique({ where: { id: mock.id } });
  assert(before, "Mock fixture missing before export");

  runExport(["--mockId", mock.id, "--scope", "admin"]);
  runExport(["--mockId", mock.id, "--scope", "learner-preview"]);
  runExport(["--mockId", mock.id, "--scope", "admin", "--format", "json"]);
  runExport(["--mockId", mock.id, "--scope", "admin", "--format", "markdown"]);
  runExport(["--mockId", mock.id, "--scope", "admin", "--format", "csv"]);
  runExport(["--mockId", mock.id, "--scope", "admin", "--format", "seed"]);
  runExport(["--mode", "staged-academic", "--scope", "admin", "--format", "json"]);

  const adminDir = path.join(EXPORT_ROOT, "admin");
  const learnerDir = path.join(EXPORT_ROOT, "learner-preview");
  const adminJsonPath = path.join(adminDir, "mock-test-001.json");
  const adminMarkdownPath = path.join(adminDir, "mock-test-001.md");
  const adminCsvPath = path.join(adminDir, "mock-test-001.csv");
  const adminSeedPath = path.join(adminDir, "mock-test-001-seed.ts");
  const learnerJsonPath = path.join(learnerDir, "mock-test-001.json");
  const learnerMarkdownPath = path.join(learnerDir, "mock-test-001.md");
  const learnerCsvPath = path.join(learnerDir, "mock-test-001.csv");
  const learnerSeedPath = path.join(learnerDir, "mock-test-001-seed.ts");

  const adminJson = JSON.parse(readText(adminJsonPath));
  assert(adminJson.mockId === mock.id, "Admin JSON export should target the requested mock");
  assert(adminJson.mode === "staged-academic", "Admin export should preserve staged mode");
  assert(adminJson.validator, "Admin export should include validator metadata");
  assert(Array.isArray(adminJson.blockers), "Admin export should include blocker metadata");
  assert(adminJson.publishAllowed === false, "Staged mock export must not become publishable");

  readText(adminMarkdownPath);
  readText(adminCsvPath);
  readText(adminSeedPath);

  const learnerJsonText = readText(learnerJsonPath);
  const learnerPayloads = [
    learnerJsonText,
    readText(learnerMarkdownPath),
    readText(learnerCsvPath),
    readText(learnerSeedPath),
  ].join("\n");

  for (const pattern of FORBIDDEN_LEARNER_FIELD_PATTERNS) {
    assert(!learnerPayloads.includes(pattern), `Learner preview export leaked forbidden field pattern: ${pattern}`);
  }

  const learnerJson = JSON.parse(learnerJsonText);
  assertNoForbiddenKeys(learnerJson);
  assert(learnerJson.learnerVisible === false, "Learner preview export should preserve hidden staged state");
  assert(!("validator" in learnerJson), "Learner preview export must not include validator metadata");

  const after = await prisma.prodMockTest.findUnique({ where: { id: mock.id } });
  assert(after, "Mock fixture missing after export");
  assert(after.status === before.status, "Export command must not publish or change status");
  assert(after.metadataJson === before.metadataJson, "Export command must not change learnerVisible or metadata");

  console.log("Mock export tests passed");
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

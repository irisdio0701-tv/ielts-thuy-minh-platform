import { prisma } from "@/lib/prisma";
import { canUseInMockTest } from "@/modules/content/contentLifecycle";
import { getImportedQuestionBankItems } from "@/modules/question-bank/ieltsQuestionBank";
import { buildMockTestComposerPlan } from "./mockTestComposer";
import { FULL_IELTS_ACADEMIC_REQUIREMENTS } from "./mockTestComposer";
import { validateMockTestForPublish } from "./mockTestPublishValidator";
import { recordAuditEvent } from "@/modules/ops/auditEvent";

export type CreateDraftMockTestInput = {
  title?: string;
  createdBy?: string;
};

let mockTablesReadyCache: boolean | null = null;

async function prodMockTablesReady() {
  if (mockTablesReadyCache !== null) return mockTablesReadyCache;
  try {
    await prisma.prodMockTest.findFirst({ select: { id: true } });
    mockTablesReadyCache = true;
    return true;
  } catch {
    return false;
  }
}

export async function createDraftMockTestFromComposerPlan(input: CreateDraftMockTestInput = {}) {
  if (!(await prodMockTablesReady())) {
    return {
      ok: false as const,
      reason: "MOCK_TEST_TABLES_MISSING",
      message: "Mock test tables are not available. Run Prisma migrations before creating persisted mock tests.",
      plan: buildMockTestComposerPlan(),
    };
  }

  const plan = buildMockTestComposerPlan();
  if (!plan.publishable) {
    return {
      ok: false as const,
      reason: "MOCK_TEST_COMPOSITION_BLOCKED",
      message: "A full IELTS mock test draft cannot be created until every section has enough student-ready content.",
      plan,
    };
  }

  const title = input.title?.trim() || `Full Academic IELTS Mock Test - ${new Date().toISOString().slice(0, 10)}`;

  const mockTest = await prisma.$transaction(async (tx) => {
    const created = await tx.prodMockTest.create({
      data: {
        title,
        testType: "academic_full",
        status: "draft",
        createdBy: input.createdBy || null,
        metadataJson: JSON.stringify({
          generatedAt: plan.generatedAt,
          source: "student_ready_question_bank",
          lifecyclePolicy: plan.policy,
          publishGate: "draft_only_until_admin_publish_validation_passes",
        }),
      },
    });

    for (const [sectionIndex, section] of plan.sections.entries()) {
      const createdSection = await tx.prodMockTestSection.create({
        data: {
          mockTestId: created.id,
          skill: section.skill,
          title: section.title,
          timeLimitMinutes: section.timeLimitMinutes,
          sortOrder: sectionIndex + 1,
          settingsJson: JSON.stringify({
            requirement: section.requiredQuestions,
            notes: section.notes,
            sourceCandidateCount: section.candidateCount,
          }),
        },
      });

      if (section.selectedQuestionIds.length) {
        await tx.prodMockTestQuestion.createMany({
          data: section.selectedQuestionIds.map((questionId, questionIndex) => ({
            mockTestId: created.id,
            sectionId: createdSection.id,
            questionId,
            sortOrder: questionIndex + 1,
          })),
        });
      }
    }

    return created;
  });

  return {
    ok: true as const,
    mockTestId: mockTest.id,
    status: mockTest.status,
    plan,
  };
}

function parseObject(value: string | null | undefined): Record<string, unknown> {
  if (!value) return {};
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function toIso(value: Date | string | null | undefined) {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : value;
}

export async function getRecentMockTestsForAdmin() {
  if (!(await prodMockTablesReady())) return [];

  const tests = await prisma.prodMockTest.findMany({
    orderBy: [{ updatedAt: "desc" }],
    take: 12,
  });
  const testIds = tests.map((test) => test.id);
  const [sections, questions] = await Promise.all([
    testIds.length
      ? prisma.prodMockTestSection.findMany({
          where: { mockTestId: { in: testIds } },
          orderBy: [{ mockTestId: "asc" }, { sortOrder: "asc" }],
        })
      : Promise.resolve([]),
    testIds.length
      ? prisma.prodMockTestQuestion.findMany({
          where: { mockTestId: { in: testIds } },
          orderBy: [{ mockTestId: "asc" }, { sortOrder: "asc" }],
        })
      : Promise.resolve([]),
  ]);

  const readinessEntries = await Promise.all(tests.map(async (test) => [test.id, await validateMockTestForPublish(test.id)] as const));
  const readinessById = new Map(readinessEntries);

  return tests.map((test) => ({
    id: test.id,
    title: test.title,
    testType: test.testType,
    status: test.status,
    createdBy: test.createdBy,
    publishedAt: toIso(test.publishedAt),
    createdAt: toIso(test.createdAt),
    updatedAt: toIso(test.updatedAt),
    metadata: parseObject(test.metadataJson),
    sections: sections
      .filter((section) => section.mockTestId === test.id)
      .map((section) => ({
        id: section.id,
        skill: section.skill,
        title: section.title,
        timeLimitMinutes: section.timeLimitMinutes,
        sortOrder: section.sortOrder,
        questionCount: questions.filter((question) => question.sectionId === section.id).length,
      })),
    totalQuestions: questions.filter((question) => question.mockTestId === test.id).length,
    readiness: readinessById.get(test.id) || null,
  }));
}

export async function validatePersistedMockTestForPublish(mockTestId: string) {
  if (!(await prodMockTablesReady())) {
    return {
      ok: false as const,
      reason: "MOCK_TEST_TABLES_MISSING",
      blockers: ["Mock test tables are not available. Run Prisma migrations before publishing."],
    };
  }

  const mockTest = await prisma.prodMockTest.findUnique({ where: { id: mockTestId } });
  if (!mockTest) {
    return {
      ok: false as const,
      reason: "MOCK_TEST_NOT_FOUND",
      blockers: ["Mock test was not found."],
    };
  }

  const [sections, links] = await Promise.all([
    prisma.prodMockTestSection.findMany({ where: { mockTestId }, orderBy: { sortOrder: "asc" } }),
    prisma.prodMockTestQuestion.findMany({ where: { mockTestId }, orderBy: { sortOrder: "asc" } }),
  ]);

  const items = getImportedQuestionBankItems();
  const itemById = new Map(items.map((item) => [item.id, item]));
  const blockers: string[] = [];

  for (const requirement of FULL_IELTS_ACADEMIC_REQUIREMENTS) {
    const section = sections.find((candidate) => candidate.skill === requirement.skill);
    if (!section) {
      blockers.push(`${requirement.title} section is missing.`);
      continue;
    }

    const sectionLinks = links.filter((link) => link.sectionId === section.id);
    if (sectionLinks.length < requirement.requiredQuestions) {
      blockers.push(
        `${requirement.title} needs ${requirement.requiredQuestions} questions but only ${sectionLinks.length} are linked.`,
      );
    }

    for (const link of sectionLinks) {
      const item = itemById.get(link.questionId);
      if (!item) {
        blockers.push(`${requirement.title} question ${link.questionId} is missing from the question bank.`);
        continue;
      }
      if (item.skill !== requirement.skill) {
        blockers.push(`${link.questionId} is linked to ${requirement.title} but has skill ${item.skill}.`);
      }
      if (!canUseInMockTest(item)) {
        blockers.push(`${link.questionId} no longer passes the student-ready mock-test gate.`);
      }
    }
  }

  if (mockTest.status === "archived") {
    blockers.push("Archived mock tests cannot be published.");
  }

  const strictReadiness = await validateMockTestForPublish(mockTestId);
  if (!strictReadiness.canPublish) {
    blockers.push(...strictReadiness.missing);
  }

  return {
    ok: blockers.length === 0,
    reason: blockers.length ? "MOCK_TEST_PUBLISH_BLOCKED" : null,
    blockers,
    mockTest,
    sections,
    questionCount: links.length,
  };
}

export async function publishMockTestAfterValidation(mockTestId: string, adminUserId: string) {
  await recordAuditEvent({
    eventType: "publish_requested",
    actorUserId: adminUserId,
    actorRole: "admin",
    entityType: "mock_test",
    entityId: mockTestId,
    status: "started",
  });
  const validation = await validatePersistedMockTestForPublish(mockTestId);
  if (!validation.ok || !validation.mockTest) {
    await recordAuditEvent({
      eventType: "publish_blocked",
      actorUserId: adminUserId,
      actorRole: "admin",
      entityType: "mock_test",
      entityId: mockTestId,
      status: "blocked",
      metadata: { blockers: validation.blockers },
      errorMessage: validation.reason || "MOCK_TEST_PUBLISH_BLOCKED",
    });
    return {
      ok: false as const,
      reason: validation.reason || "MOCK_TEST_PUBLISH_BLOCKED",
      blockers: validation.blockers,
    };
  }

  const previousMetadata = parseObject(validation.mockTest.metadataJson);
  const published = await prisma.prodMockTest.update({
    where: { id: mockTestId },
    data: {
      status: "published",
      publishedAt: new Date(),
      metadataJson: JSON.stringify({
        ...previousMetadata,
        publishGate: "passed",
        publishedBy: adminUserId,
        publishedValidation: {
          checkedAt: new Date().toISOString(),
          sectionCount: validation.sections.length,
          questionCount: validation.questionCount,
          policy: "Only persisted student-ready questions are allowed in published mock tests.",
        },
      }),
    },
  });
  await recordAuditEvent({
    eventType: "publish_succeeded",
    actorUserId: adminUserId,
    actorRole: "admin",
    entityType: "mock_test",
    entityId: mockTestId,
    status: "completed",
    previousStatus: validation.mockTest.status,
    newStatus: "published",
    metadata: { sectionCount: validation.sections.length, questionCount: validation.questionCount },
  });

  return {
    ok: true as const,
    mockTestId: published.id,
    status: published.status,
    publishedAt: published.publishedAt,
  };
}

export async function unpublishMockTest(mockTestId: string, adminUserId: string) {
  if (!(await prodMockTablesReady())) {
    return {
      ok: false as const,
      reason: "MOCK_TEST_TABLES_MISSING",
      message: "Mock test tables are not available. Run Prisma migrations before unpublishing.",
    };
  }

  const mockTest = await prisma.prodMockTest.findUnique({ where: { id: mockTestId } });
  if (!mockTest) {
    return { ok: false as const, reason: "MOCK_TEST_NOT_FOUND", message: "Mock test was not found." };
  }

  const previousMetadata = parseObject(mockTest.metadataJson);
  const updated = await prisma.prodMockTest.update({
    where: { id: mockTestId },
    data: {
      status: "draft",
      publishedAt: null,
      metadataJson: JSON.stringify({
        ...previousMetadata,
        unpublishedBy: adminUserId,
        unpublishedAt: new Date().toISOString(),
      }),
    },
  });

  return { ok: true as const, mockTestId: updated.id, status: updated.status };
}

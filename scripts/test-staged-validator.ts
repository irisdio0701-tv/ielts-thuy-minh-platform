import { prisma } from "../src/lib/prisma";
import { validateMockTestForStaging } from "../src/modules/mock-test/mockTestPublishValidator";
import { runStagedMockGeneration } from "./lib/stagedMockGeneration";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const source = "staged_validator_test";

async function cleanup() {
  const mocks = await prisma.prodMockTest.findMany({ where: { metadataJson: { contains: `"source":"${source}"` } }, select: { id: true } });
  const ids = mocks.map((mock) => mock.id);
  if (!ids.length) return;
  await prisma.prodMockTestQuestion.deleteMany({ where: { mockTestId: { in: ids } } });
  await prisma.prodMockTestSection.deleteMany({ where: { mockTestId: { in: ids } } });
  await prisma.prodMockTest.deleteMany({ where: { id: { in: ids } } });
}

async function main() {
  await cleanup();
  const generated = await runStagedMockGeneration({ apply: true, limit: 1, source });
  const row = generated.results.find((result) => "mockId" in result);
  assert(row && "mockId" in row, "A staged validation fixture must be created.");
  const validation = await validateMockTestForStaging(row.mockId);
  assert(validation.structurallyComplete, "Staged mock must be structurally complete.");
  assert(validation.stagedReady, "Staged mock must be staged-ready.");
  assert(!validation.strictAcademicReady, "Staged mock must not be strict academic ready before audio/Reading review.");
  assert(!validation.publishAllowed, "Staged mock must not be publishable.");
  assert(!validation.learnerVisibleAllowed, "Staged mock must not be learner-visible.");
  await cleanup();
  await prisma.$disconnect();
  console.log("Staged validator test passed.");
}

main().catch(async (error) => {
  console.error(error);
  await cleanup().catch(() => undefined);
  await prisma.$disconnect();
  process.exit(1);
});


import { prisma } from "../src/lib/prisma";
import { runGenerateMaxMocks } from "./lib/mockGeneration";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const source = "max_mock_generator_test";

async function countTestMocks() {
  return prisma.prodMockTest.count({ where: { metadataJson: { contains: `"source":"${source}"` } } });
}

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
  const beforeDryRun = await countTestMocks();
  const dryRun = await runGenerateMaxMocks({ limit: 1, includeDrafts: true, source });
  const afterDryRun = await countTestMocks();
  assert(dryRun.results.every((entry) => entry.action === "dry_run"), "Default generation must be dry-run.");
  assert(beforeDryRun === afterDryRun, "Dry-run must not write ProdMockTest records.");

  const applied = await runGenerateMaxMocks({ apply: true, includeDrafts: true, limit: 1, source });
  const afterApply = await countTestMocks();
  assert(applied.results.length <= 1, "Limited apply should create at most one mock.");
  assert(afterApply === applied.results.length, "Apply should create deterministic test mock records.");

  const appliedAgain = await runGenerateMaxMocks({ apply: true, includeDrafts: true, limit: 1, source });
  const afterSecondApply = await countTestMocks();
  assert(afterSecondApply === afterApply, "Applying twice must not duplicate the same content combination.");
  assert(appliedAgain.results.every((entry) => entry.action === "existing" || entry.action === "created"), "Second apply should reuse existing mock records.");

  const publishAttempt = await runGenerateMaxMocks({ apply: true, publish: true, publishableOnly: true, limit: 1, source });
  for (const entry of publishAttempt.results) {
    if (entry.validation && !entry.validation.canPublish) {
      assert(!entry.learnerVisible, "Invalid generated mock must not become learner-visible.");
    }
  }
  await cleanup();
  await prisma.$disconnect();
  console.log("Maximum mock generation test passed.");
}

main().catch(async (error) => {
  console.error(error);
  await cleanup().catch(() => undefined);
  await prisma.$disconnect();
  process.exit(1);
});


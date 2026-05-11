import { prisma } from "../src/lib/prisma";
import { buildStagedMockPlan, runStagedMockGeneration } from "./lib/stagedMockGeneration";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const source = "staged_generation_test";

async function countMocks() {
  return prisma.prodMockTest.count({ where: { metadataJson: { contains: `"source":"${source}"` } } });
}

async function countMocksByContentHash(contentHash: string) {
  return prisma.prodMockTest.count({
    where: {
      AND: [
        { metadataJson: { contains: `"mode":"staged-academic"` } },
        { metadataJson: { contains: `"contentHash":"${contentHash}"` } },
      ],
    },
  });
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
  const plan = await buildStagedMockPlan();
  const firstContentHash = plan.plan[0]?.contentHash;
  assert(firstContentHash, "Staged plan must contain at least one mock candidate.");
  const existingForHash = await countMocksByContentHash(firstContentHash);

  const dryRun = await runStagedMockGeneration({ limit: 1, source });
  assert(dryRun.results.every((result) => result.action === "dry_run"), "Staged generation must be dry-run by default.");
  assert(await countMocks() === 0, "Dry-run must not create DB records.");

  const generated = await runStagedMockGeneration({ apply: true, limit: 1, source });
  assert(generated.results.length === 1, "--limit 1 must create exactly one staged mock result.");
  assert(await countMocksByContentHash(firstContentHash) === 1, "--limit 1 apply must create or reuse exactly one staged mock for the content hash.");
  if (existingForHash === 0) {
    assert(await countMocks() === 1, "--limit 1 apply must create exactly one test-owned staged mock when no prior hash match exists.");
  }
  const row = generated.results[0];
  assert(!row.learnerVisible, "Staged mock must not be learner-visible.");
  assert(row.validation?.stagedReady, "Staged mock must be structurally staged-ready.");
  assert(row.validation?.blockers.includes("audio_not_approved"), "Staged mock must include audio_not_approved blocker.");
  assert(row.validation?.moduleStatus.listeningSectionCount === 4, "Staged mock must have 4 Listening sections.");
  assert(row.validation?.moduleStatus.readingSectionCount === 3, "Staged mock must have 3 Reading sections.");
  assert(row.validation?.moduleStatus.reading.questionCount === 40, "Staged mock must have 40 Reading questions.");

  const generatedAgain = await runStagedMockGeneration({ apply: true, limit: 1, source });
  assert(await countMocksByContentHash(firstContentHash) === 1, "Staged generation must be idempotent.");
  assert(generatedAgain.results[0]?.action === "existing", "Rerun should reuse the existing staged mock.");

  await cleanup();
  await prisma.$disconnect();
  console.log("Staged mock generation test passed.");
}

main().catch(async (error) => {
  console.error(error);
  await cleanup().catch(() => undefined);
  await prisma.$disconnect();
  process.exit(1);
});

import { writeQuestionPublishBatchPlan } from "@/modules/question-bank/questionPublishBatchPlanner";

function arg(name: string, fallback?: string) {
  const prefix = `--${name}=`;
  const found = process.argv.find((item) => item.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
}

const batchSize = Number(arg("batch-size", "10000"));
const plan = writeQuestionPublishBatchPlan({ batchSize: Number.isFinite(batchSize) ? batchSize : 10000 });

console.log(
  JSON.stringify(
    {
      generatedAt: plan.generatedAt,
      batchSize: plan.batchSize,
      totalVirtualQuestions: plan.totalVirtualQuestions,
      readyToPublish: plan.readyToPublish,
      blocked: plan.blocked,
      readyBatchCount: plan.readyBatchCount,
      blockedBatchCount: plan.blockedBatchCount,
      firstReadyBatch: plan.firstReadyBatches[0] || null,
      firstBlockedBatch: plan.firstBlockedBatches[0] || null,
      audioDeleted: plan.audioDeleted,
      outputPath: plan.outputPath,
    },
    null,
    2,
  ),
);

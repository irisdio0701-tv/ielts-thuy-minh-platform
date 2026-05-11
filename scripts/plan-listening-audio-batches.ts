import { writeListeningAudioBatchPlan } from "@/modules/listening/audioBatchPlanner";

function arg(name: string, fallback?: string) {
  const prefix = `--${name}=`;
  const found = process.argv.find((item) => item.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
}

const batchSize = Number(arg("batch-size", "10000"));
const plan = writeListeningAudioBatchPlan({ batchSize: Number.isFinite(batchSize) ? batchSize : 10000 });

console.log(
  JSON.stringify(
    {
      generatedAt: plan.generatedAt,
      totalVirtualListeningQuestions: plan.totalVirtualListeningQuestions,
      existingAudioCount: plan.existingAudioCount,
      blockedUntilRealAudio: plan.blockedUntilRealAudio,
      batchSize: plan.batchSize,
      batchCount: plan.batchCount,
      estimatedAudioMinutes: plan.estimatedAudioMinutes,
      estimatedTranscriptCharacters: plan.estimatedTranscriptCharacters,
      firstBatch: plan.firstTenBatches[0] || null,
      audioDeleted: plan.audioDeleted,
      outputPath: plan.outputPath,
    },
    null,
    2,
  ),
);

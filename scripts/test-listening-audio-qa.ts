import { prisma } from "../src/lib/prisma";
import {
  approveListeningAudio,
  audioReadinessFromSection,
  generateListeningAudioForSection,
  rejectListeningAudio,
} from "../src/modules/listening/listeningAudioQa";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function main() {
  const suffix = Date.now();
  const mock = await prisma.prodMockTest.create({ data: { title: `Audio QA ${suffix}`, testType: "academic", status: "draft" } });
  const section = await prisma.prodMockTestSection.create({
    data: { mockTestId: mock.id, skill: "listening", title: "Listening Section 1", timeLimitMinutes: 30, sortOrder: 1, settingsJson: "{}" },
  });
  try {
    const initial = audioReadinessFromSection(section);
    assert(initial.audioStatus === "missing", "No audio URL should be missing");
    assert(!initial.learnerReady, "Missing audio must not be learner-ready");

    const approveMissing = await approveListeningAudio({ sectionId: section.id, actorId: "codex-test" });
    assert(!approveMissing.ok && approveMissing.code === "AUDIO_MISSING", "Cannot approve without audio URL");

    const withAudio = await prisma.prodMockTestSection.update({
      where: { id: section.id },
      data: { settingsJson: JSON.stringify({ audioUrl: "/audio/listening.mp3", audioStatus: "needs_review", audioScript: "This is a safe test script for audio QA workflow checks." }) },
    });
    assert(audioReadinessFromSection(withAudio).audioStatus === "needs_review", "Generated audio should require review");

    const approved = await approveListeningAudio({ sectionId: section.id, actorId: "codex-test" });
    assert(approved.ok && approved.data.learnerReady, "Approved audio with URL should be learner-ready");

    const rejected = await rejectListeningAudio({ sectionId: section.id, actorId: "codex-test", reason: "Voice quality rejected" });
    assert(rejected.ok && rejected.data.audioStatus === "rejected" && !rejected.data.learnerReady, "Rejected audio must not be learner-ready");

    const originalOpenAI = process.env.OPENAI_API_KEY;
    const originalTts = process.env.OPENAI_API_KEY_TTS;
    delete process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_API_KEY_TTS;
    const missingConfig = await generateListeningAudioForSection({ sectionId: section.id, actorId: "codex-test" });
    process.env.OPENAI_API_KEY = originalOpenAI;
    if (originalTts === undefined) delete process.env.OPENAI_API_KEY_TTS;
    else process.env.OPENAI_API_KEY_TTS = originalTts;
    assert(!missingConfig.ok && missingConfig.code === "TTS_NOT_CONFIGURED", "Missing TTS config should return safe admin error");
  } finally {
    await prisma.prodMockTestSection.deleteMany({ where: { mockTestId: mock.id } });
    await prisma.prodMockTest.deleteMany({ where: { id: mock.id } });
    await prisma.$disconnect();
  }
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});

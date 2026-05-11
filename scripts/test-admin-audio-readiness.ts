import { prisma } from "../src/lib/prisma";
import { getListeningAudioReadinessDashboard, approveListeningAudio, rejectListeningAudio } from "../src/modules/listening/listeningAudioQa";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function main() {
  const suffix = Date.now();
  const mock = await prisma.prodMockTest.create({ data: { title: `Admin Audio Readiness ${suffix}`, testType: "academic", status: "draft" } });
  const approved = await prisma.prodMockTestSection.create({
    data: { mockTestId: mock.id, skill: "listening", title: `Approved Audio ${suffix}`, timeLimitMinutes: 30, sortOrder: 1, settingsJson: JSON.stringify({ audioUrl: "/audio/approved.mp3", audioStatus: "approved", audioScript: "A complete script for approved listening audio readiness testing." }) },
  });
  const missing = await prisma.prodMockTestSection.create({
    data: { mockTestId: mock.id, skill: "listening", title: `Missing Audio ${suffix}`, timeLimitMinutes: 30, sortOrder: 2, settingsJson: JSON.stringify({ audioScript: "A complete script but no audio URL yet." }) },
  });
  try {
    const dashboard = await getListeningAudioReadinessDashboard({ limit: 20, search: String(suffix) });
    assert(dashboard.rows.length >= 2, "Readiness dashboard should render matching rows.");
    assert(dashboard.rows.some((row) => row.sectionId === approved.id && row.learnerReady), "Approved audio with URL should be learner-ready.");
    assert(dashboard.rows.some((row) => row.sectionId === missing.id && !row.learnerReady), "Missing audio should not be learner-ready.");

    const approvedOnly = await getListeningAudioReadinessDashboard({ limit: 20, search: String(suffix), audioStatus: "approved" });
    assert(approvedOnly.rows.every((row) => row.audioStatus === "approved"), "Audio status filter should work.");

    const approveMissing = await approveListeningAudio({ sectionId: missing.id, actorId: "codex-admin-audio-test" });
    assert(!approveMissing.ok && approveMissing.code === "AUDIO_MISSING", "Approve must be blocked without audioUrl.");

    const rejected = await rejectListeningAudio({ sectionId: approved.id, actorId: "codex-admin-audio-test", reason: "Regression test rejection" });
    assert(rejected.ok && !rejected.data.learnerReady && rejected.data.audioStatus === "rejected", "Rejected audio must not be learner-ready.");
  } finally {
    await prisma.prodAuditLog.deleteMany({ where: { actorId: "codex-admin-audio-test" } });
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

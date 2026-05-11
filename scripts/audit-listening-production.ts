import { prisma } from "../src/lib/prisma";
import { getListeningAudioReadinessDashboard } from "../src/modules/listening/listeningAudioQa";
import { AuditCheck, loadDotEnv, reportPaths, writeJsonReport, writeMarkdownReport } from "./lib/productionAuditUtils";

loadDotEnv();

async function main() {
  const dashboard = await getListeningAudioReadinessDashboard({ limit: 200, page: 1 });
  const rows = dashboard.rows;
  const approvedWithoutUrl = rows.filter((row) => row.audioStatus === "approved" && !row.audioUrl);
  const generatedAutoApproved = rows.filter((row) => row.audioStatus === "approved" && row.generatedAt && (!row.reviewedAt || !row.reviewedBy));
  const learnerReadyInvalid = rows.filter((row) => row.learnerReady && (row.audioStatus !== "approved" || !row.audioUrl));
  const missingScript = rows.filter((row) => !row.scriptPresent);
  const blockedMocks = new Set(rows.filter((row) => !row.learnerReady).map((row) => row.mockTestId));

  const checks: AuditCheck[] = [
    { name: "TTS configuration", status: dashboard.ttsConfigured ? "pass" : "warning", message: dashboard.ttsConfigured ? "TTS generation can be called." : "TTS is not configured. Admin generation returns a safe warning.", productionBlocker: false },
    { name: "Approved audio requires URL", status: approvedWithoutUrl.length ? "blocked" : "pass", message: `${approvedWithoutUrl.length} approved rows are missing audioUrl.`, productionBlocker: approvedWithoutUrl.length > 0 },
    { name: "Learner-ready validity", status: learnerReadyInvalid.length ? "fail" : "pass", message: `${learnerReadyInvalid.length} learner-ready rows violate approved audioUrl rule.`, productionBlocker: learnerReadyInvalid.length > 0 },
    { name: "Generated audio review gate", status: generatedAutoApproved.length ? "warning" : "pass", message: `${generatedAutoApproved.length} approved rows look generated without explicit reviewedAt/reviewedBy.`, productionBlocker: false },
    { name: "Script/transcript presence", status: missingScript.length ? "warning" : "pass", message: `${missingScript.length} sampled rows are missing script/transcript.`, productionBlocker: false },
  ];

  const mockTests = await prisma.prodMockTest.count();
  const output = {
    generatedAt: new Date().toISOString(),
    ttsConfigured: dashboard.ttsConfigured,
    counts: dashboard.counts,
    totalMockTests: mockTests,
    sampledRows: rows.length,
    blockedMockTestsDueToAudio: blockedMocks.size,
    approvedWithoutUrl: approvedWithoutUrl.map((row) => row.sectionId),
    generatedAutoApproved: generatedAutoApproved.map((row) => row.sectionId),
    learnerReadyInvalid: learnerReadyInvalid.map((row) => row.sectionId),
    missingScriptCount: missingScript.length,
    topBlockers: rows.filter((row) => !row.learnerReady).slice(0, 25).map((row) => ({
      sectionId: row.sectionId,
      title: row.title,
      audioStatus: row.audioStatus,
      blockingReason: row.blockingReason || row.warning,
    })),
  };
  const paths = reportPaths("listening-production", "summary.md", "listening-audit.json");
  writeMarkdownReport(paths.markdown, "Listening production audit", checks, [
    "## Counts",
    "",
    `- Total Listening sections: ${dashboard.counts.total}`,
    `- Approved: ${dashboard.counts.approved}`,
    `- Needs review: ${dashboard.counts.needs_review}`,
    `- Missing audio: ${dashboard.counts.missing}`,
    `- Rejected: ${dashboard.counts.rejected}`,
    `- Learner-ready: ${dashboard.counts.learnerReady}`,
    `- Blocked mock tests due to sampled audio rows: ${blockedMocks.size}`,
    "",
  ]);
  writeJsonReport(paths.json, output);
  writeMarkdownReport(`${paths.base}/blockers.md`, "Listening production blockers", output.topBlockers.map((blocker) => ({
    name: blocker.sectionId,
    status: "blocked",
    message: `${blocker.title}: ${blocker.blockingReason || "Not learner-ready"}`,
    productionBlocker: true,
  })));
  await prisma.$disconnect();
  console.log(`Listening production audit written to ${paths.markdown}`);
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});

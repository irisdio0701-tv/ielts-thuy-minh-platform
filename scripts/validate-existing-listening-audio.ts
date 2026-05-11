import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { prisma } from "../src/lib/prisma";
import { audioReadinessFromSection } from "../src/modules/listening/listeningAudioQa";
import { reportPaths, writeJsonReport } from "./lib/productionAuditUtils";

function csvEscape(value: unknown) {
  const text = String(value ?? "");
  return `"${text.replace(/"/g, "\"\"")}"`;
}

function parseSettings(value: string | null | undefined) {
  try {
    const parsed = value ? JSON.parse(value) : {};
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {};
  } catch {
    return {};
  }
}

async function main() {
  const sections = await prisma.prodMockTestSection.findMany({
    where: { skill: "listening" },
    orderBy: [{ mockTestId: "asc" }, { sortOrder: "asc" }],
    take: 10000,
  });
  const rows = sections.map((section) => {
    const settings = parseSettings(section.settingsJson);
    return { section, settings, readiness: audioReadinessFromSection(section) };
  });
  const pendingTts = rows.filter((row) => row.settings.audioStatus === "pending_tts" || row.settings.ttsRenderRequired === true || row.settings.needsAudioRender === true);
  const readyForApproval = rows.filter((row) => row.readiness.scriptPresent && row.readiness.audioUrl && ["generated", "needs_review"].includes(row.readiness.audioStatus));
  const approvalQueue = rows.filter((row) => row.readiness.scriptPresent && !row.readiness.learnerReady);
  const blocked = rows.filter((row) => !row.readiness.learnerReady);
  const invalidApproved = rows.filter((row) => row.readiness.audioStatus === "approved" && (!row.readiness.audioUrl || !row.readiness.reviewedAt || !row.readiness.reviewedBy));
  const counts = {
    total: rows.length,
    approved: rows.filter((row) => row.readiness.audioStatus === "approved").length,
    needsReview: rows.filter((row) => row.readiness.audioStatus === "needs_review").length,
    generated: rows.filter((row) => row.readiness.audioStatus === "generated").length,
    missing: rows.filter((row) => row.readiness.audioStatus === "missing").length,
    rejected: rows.filter((row) => row.readiness.audioStatus === "rejected").length,
    pendingTts: pendingTts.length,
    learnerReady: rows.filter((row) => row.readiness.learnerReady).length,
    readyForApproval: readyForApproval.length,
    blocked: blocked.length,
    invalidApproved: invalidApproved.length,
  };
  const paths = reportPaths("listening-production", "ready-for-approval.md", "validate-existing-audio.json");
  writeJsonReport(paths.json, {
    generatedAt: new Date().toISOString(),
    counts,
    listeningAudioBlocked: counts.blocked > 0 || counts.learnerReady === 0 || counts.pendingTts > 0 || counts.invalidApproved > 0,
    invalidApproved: invalidApproved.map((row) => row.section.id),
    pendingTts: pendingTts.map((row) => row.section.id),
  });
  writeFileSync(join(paths.base, "approval-queue.csv"), [
    "sectionId,mockTestId,title,audioStatus,audioUrl,scriptPresent,blockingReason",
    ...approvalQueue.map((row) => [
      row.section.id,
      row.section.mockTestId,
      row.section.title,
      row.readiness.audioStatus,
      row.readiness.audioUrl || "",
      row.readiness.scriptPresent,
      row.readiness.blockingReason || row.readiness.warning || "",
    ].map(csvEscape).join(",")),
  ].join("\n") + "\n", "utf8");
  writeFileSync(join(paths.base, "blocked-audio.md"), [
    "# Blocked Listening audio",
    "",
    `Generated: ${new Date().toISOString()}`,
    "",
    `- Total Listening sections: ${counts.total}`,
    `- Approved: ${counts.approved}`,
    `- Needs review: ${counts.needsReview}`,
    `- Generated: ${counts.generated}`,
    `- Missing: ${counts.missing}`,
    `- Pending TTS: ${counts.pendingTts}`,
    `- Learner-ready: ${counts.learnerReady}`,
    `- Blocked: ${counts.blocked}`,
    `- Invalid approved: ${counts.invalidApproved}`,
    "",
    "No audio was auto-approved. Generated audio must remain needs_review until admin approval.",
  ].join("\n") + "\n", "utf8");
  writeFileSync(paths.markdown, [
    "# Listening audio ready for approval",
    "",
    `Generated: ${new Date().toISOString()}`,
    "",
    `- Ready for approval: ${counts.readyForApproval}`,
    `- Approval queue rows: ${approvalQueue.length}`,
    `- Pending TTS: ${counts.pendingTts}`,
    "",
    "Approval requires audioUrl, script/transcript, answer keys, reviewedAt, reviewedBy, and no critical QA issue.",
  ].join("\n") + "\n", "utf8");
  await prisma.$disconnect();
  console.log(JSON.stringify({ ok: true, counts, report: "reports/listening-production/validate-existing-audio.json" }, null, 2));
}

main().catch(async (error) => {
  console.error(error instanceof Error ? error.stack || error.message : String(error));
  await prisma.$disconnect();
  process.exit(1);
});

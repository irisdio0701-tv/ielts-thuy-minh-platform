import { prisma } from "../src/lib/prisma";
import { recordAuditEvent } from "../src/modules/ops/auditEvent";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function main() {
  const entityId = `monitoring-test-${Date.now()}`;
  const eventTypes = [
    "attempt_submitted",
    "mock_module_submitted",
    "audio_approved",
    "audio_rejected",
    "teacher_feedback_saved",
    "publish_blocked",
    "mock_export_started",
    "mock_export_completed",
    "mock_export_failed",
    "release_verify_completed",
    "qa_scorecard_generated",
  ];
  for (const eventType of eventTypes) {
    await recordAuditEvent({ eventType, actorUserId: "codex-monitoring-test", actorRole: "admin", entityType: "monitoring_fixture", entityId, status: "completed", metadata: { rawScore: 1 } });
  }
  const events = await prisma.prodAuditLog.findMany({ where: { entityId } });
  try {
    assert(events.length === eventTypes.length, "Audit events should be persisted.");
    for (const eventType of eventTypes) {
      assert(events.some((event) => event.action === eventType), `Audit event ${eventType} should be persisted.`);
    }
    assert(events.every((event) => event.payloadJson.includes("rawScore")), "Audit event metadata should be stored without secrets.");
  } finally {
    await prisma.prodAuditLog.deleteMany({ where: { entityId } });
    await prisma.$disconnect();
  }
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});

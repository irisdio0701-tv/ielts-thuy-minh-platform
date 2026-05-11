import { transitionStatus } from "@/modules/shared/contentLifecycle";
import type { ContentItem } from "@/modules/shared/types";
import { evaluateContentPublishGate } from "./publishGate";

export function publishContent(item: ContentItem, actorId: string) {
  const gate = evaluateContentPublishGate(item);
  if (!gate.ok) {
    return {
      ok: false,
      error: {
        code: "PUBLISH_GATE_BLOCKED",
        message: `Cannot publish. Blocking requirements: ${gate.blockers.map((blocker) => blocker.label).join(", ")}.`,
      },
      gate,
    };
  }

  return {
    ok: true,
    data: transitionStatus(item, "published", actorId, "Published after strict production gate review."),
    gate,
  };
}

export type ProductionMode = "full" | "beta" | "practice-only";

export type ProductionDecisionMatrix = {
  productionMode: ProductionMode;
  listeningAudioRequired: boolean;
  speakingAudioUploadRequired: boolean;
  externalMonitoringRequired: boolean;
  allowNoStrictMocksProduction: boolean;
  requireHumanReview: boolean;
  explicit: Record<string, boolean>;
  disabledFeatures: string[];
  requiredFeatures: string[];
  productDecisionWarnings: string[];
};

function raw(name: string, env: Record<string, string | undefined>) {
  return env[name]?.trim();
}

function flag(name: string, defaultValue: boolean, env: Record<string, string | undefined>) {
  const value = raw(name, env);
  if (value == null || value === "") return { value: defaultValue, explicit: false };
  if (/^(1|true|yes|on)$/i.test(value)) return { value: true, explicit: true };
  if (/^(0|false|no|off)$/i.test(value)) return { value: false, explicit: true };
  return { value: defaultValue, explicit: false };
}

function mode(env: Record<string, string | undefined>): ProductionMode {
  const value = raw("PRODUCTION_MODE", env)?.toLowerCase();
  if (value === "full" || value === "practice-only" || value === "beta") return value;
  return "beta";
}

export function getProductionDecisionMatrix(env: Record<string, string | undefined> = process.env): ProductionDecisionMatrix {
  const productionMode = mode(env);
  const fullMode = productionMode === "full";
  const practiceOnly = productionMode === "practice-only";
  const listening = flag("LISTENING_AUDIO_REQUIRED", fullMode, env);
  const speaking = flag("SPEAKING_AUDIO_UPLOAD_REQUIRED", fullMode, env);
  const monitoring = flag("EXTERNAL_MONITORING_REQUIRED", fullMode, env);
  const noStrictMocks = flag("ALLOW_NO_STRICT_MOCKS_PRODUCTION", productionMode !== "full", env);
  const humanReview = flag("REQUIRE_HUMAN_REVIEW", false, env);
  const disabledFeatures: string[] = [];
  const requiredFeatures = ["strong auth/session secret", "database", "production app URL", "no learner data leaks", "release commands"];
  const productDecisionWarnings: string[] = [];

  if (productionMode === "beta") productDecisionWarnings.push("PRODUCTION_MODE=beta keeps productionReady=false by design.");
  if (listening.value) requiredFeatures.push("approved learner-ready Listening audio");
  else {
    disabledFeatures.push("learner-ready Listening audio requirement");
    productDecisionWarnings.push("LISTENING_AUDIO_REQUIRED=false means audio-pending mocks must stay hidden or blocked.");
  }
  if (speaking.value) requiredFeatures.push("object storage for Speaking binary upload");
  else {
    disabledFeatures.push("Speaking binary audio upload");
    productDecisionWarnings.push("SPEAKING_AUDIO_UPLOAD_REQUIRED=false means text fallback is the production path until storage is configured.");
  }
  if (monitoring.value) requiredFeatures.push("external monitoring sink");
  else {
    disabledFeatures.push("external monitoring sink as a hard blocker");
    productDecisionWarnings.push("EXTERNAL_MONITORING_REQUIRED=false accepts internal audit/report monitoring for this launch mode.");
  }
  if (noStrictMocks.value) {
    disabledFeatures.push("strict learner-ready full mock requirement");
    productDecisionWarnings.push("ALLOW_NO_STRICT_MOCKS_PRODUCTION=true allows launch without learner-visible strict mocks; staged mocks must remain hidden.");
  } else {
    requiredFeatures.push("at least one learner-ready strict mock");
  }
  if (humanReview.value) requiredFeatures.push("manual human review completion");
  else disabledFeatures.push("manual human review as a blocker");

  return {
    productionMode,
    listeningAudioRequired: listening.value,
    speakingAudioUploadRequired: speaking.value,
    externalMonitoringRequired: monitoring.value,
    allowNoStrictMocksProduction: noStrictMocks.value,
    requireHumanReview: humanReview.value,
    explicit: {
      PRODUCTION_MODE: Boolean(raw("PRODUCTION_MODE", env)),
      LISTENING_AUDIO_REQUIRED: listening.explicit,
      SPEAKING_AUDIO_UPLOAD_REQUIRED: speaking.explicit,
      EXTERNAL_MONITORING_REQUIRED: monitoring.explicit,
      ALLOW_NO_STRICT_MOCKS_PRODUCTION: noStrictMocks.explicit,
      REQUIRE_HUMAN_REVIEW: humanReview.explicit,
    },
    disabledFeatures,
    requiredFeatures,
    productDecisionWarnings,
  };
}

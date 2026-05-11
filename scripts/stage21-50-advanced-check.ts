import { advancedFeatureFlags, advancedStages, canEnableAdvancedStage } from "../src/modules/stages21to50/advancedExpansionData";
const failures: string[] = [];
if (advancedStages.length !== 30) failures.push("Expected 30 advanced stages from 21 to 50.");
const aiFlag = advancedFeatureFlags.find((flag) => flag.key === "AI_TEACHER_ENABLED");
if (!aiFlag || aiFlag.enabled) failures.push("AI_TEACHER_ENABLED must exist and stay disabled for Stage 40.");
if (canEnableAdvancedStage(40).allowed) failures.push("Stage 40 must not be enableable by default.");
for (const stage of advancedStages) {
  if (!stage.guardrail || !stage.modules.length) failures.push("Stage " + stage.stage + " is missing guardrail or modules.");
}
console.log(JSON.stringify({ ok: failures.length === 0, stages: advancedStages.length, disabledRiskFlags: advancedFeatureFlags.filter((flag) => !flag.enabled).length, failures }, null, 2));
if (failures.length) process.exit(1);

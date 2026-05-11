import { qaSuites, securityControls, stagePackSummary } from "../src/modules/stages12to20/opsData";
const failures: string[] = [];
if (!stagePackSummary.some((stage) => stage.stage === 20 && stage.status === "ready")) failures.push("Stage 20 orchestration is not ready.");
if (!qaSuites.some((suite) => suite.id === "qa_scoring")) failures.push("Scoring QA suite missing.");
if (!securityControls.some((control) => control.control === "Published content gate" && control.status === "ready")) failures.push("Published content gate control missing.");
console.log(JSON.stringify({ ok: failures.length === 0, suites: qaSuites.length, failures }, null, 2));
if (failures.length) process.exit(1);

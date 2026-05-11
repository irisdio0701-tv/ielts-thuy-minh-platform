import { getMega500Summary, mega500Domains, mega500Stages, mega500ExecutionPolicy } from "../src/modules/stages221to720/mega500Data";
const failures: string[] = [];
function check(condition: boolean, message: string) { if (!condition) failures.push(message); }
const summary = getMega500Summary();
check(summary.brand === "IELTS TRANG ANH", "Brand must be IELTS TRANG ANH.");
check(summary.scoreLabel === "Estimated IELTS-style Band", "Score label must remain Estimated IELTS-style Band.");
check(mega500Stages.length === 500, "Expected exactly 500 stages.");
check(mega500Domains.length === 25, "Expected exactly 25 domains.");
check(mega500Stages[0]?.stage === 221, "First stage must be 221.");
check(mega500Stages[mega500Stages.length - 1]?.stage === 720, "Last stage must be 720.");
check(mega500Stages.every((stage, index) => stage.stage === 221 + index), "Stages must be contiguous from 221 to 720.");
check(mega500Domains.every((domain) => domain.stageCount === 20), "Each domain must contain exactly 20 stages.");
check(mega500ExecutionPolicy.doNotBuildBlindly === true, "Mega plan must enforce domain-by-domain execution, not blind bulk build.");
check(mega500Stages.every((stage) => stage.acceptance_criteria.some((item) => item.toLowerCase().includes("no official"))), "Every stage should retain safe wording acceptance criteria.");
if (failures.length > 0) { console.error("Mega 500 check failed:"); for (const failure of failures) console.error("- " + failure); process.exit(1); }
console.log("Mega 500 check passed.");
console.log("Stages: " + mega500Stages.length);
console.log("Domains: " + mega500Domains.length);
console.log("P0: " + summary.p0 + ", P1: " + summary.p1 + ", P2: " + summary.p2);
console.log("Next domain: " + summary.currentRecommendedDomain?.domain);


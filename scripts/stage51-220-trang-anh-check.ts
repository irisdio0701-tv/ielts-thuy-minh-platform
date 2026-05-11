import { TRANG_ANH_BRAND, uiuxStages } from "../src/modules/stages51to100/uiuxData";
import { scoringAudioStages, scoringResultSchema, audioItemAnswerKeySchema } from "../src/modules/stages101to200/scoringAudioData";
import { questionAuditStages, auditReadinessIssues, getPublishGateSummary } from "../src/modules/stages201to220/questionAuditData";
const failures: string[] = [];
function check(condition: boolean, message: string) { if (!condition) failures.push(message); }
check(TRANG_ANH_BRAND.name === "IELTS THÙY MINH", "Brand name must be IELTS THÙY MINH.");
check(uiuxStages.length === 50, "Expected 50 UI/UX stages for 51-100.");
check(scoringAudioStages.length === 100, "Expected 100 scoring/audio stages for 101-200.");
check(questionAuditStages.length === 20, "Expected 20 audit stages for 201-220.");
check(String(scoringResultSchema.estimated_band).length > 0, "Scoring result schema must include estimated_band.");
check(Object.prototype.hasOwnProperty.call(audioItemAnswerKeySchema, "correct_answer"), "Audio schema must include correct_answer.");
check(Object.prototype.hasOwnProperty.call(audioItemAnswerKeySchema, "acceptable_answers"), "Audio schema must include acceptable_answers.");
check(getPublishGateSummary().importIsNotPublish === true, "Publish gate must enforce import-is-not-publish.");
check(auditReadinessIssues.some((issue) => issue.severity === "critical"), "Audit readiness data must include at least one critical blocking issue.");
const unsafeText = JSON.stringify({ brand: TRANG_ANH_BRAND, uiuxStages, scoringAudioStages, questionAuditStages });
check(!unsafeText.includes("certified IELTS band"), "Unsafe certificate wording found in student-facing data.");
if (failures.length > 0) { console.error("Thùy Minh 51-220 check failed:"); for (const failure of failures) console.error("- " + failure); process.exit(1); }
console.log("Thùy Minh 51-220 check passed.");
console.log("UI/UX stages: " + uiuxStages.length);
console.log("Scoring/audio stages: " + scoringAudioStages.length);
console.log("Question audit stages: " + questionAuditStages.length);
console.log("Publish blocked by readiness gate: " + getPublishGateSummary().publishBlocked);


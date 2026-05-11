import { remaining280AuditRecords, getRemaining280Summary } from "../src/modules/stages441to720/remaining280AuditData";
const failures: string[] = [];
function check(condition: boolean, message: string) { if (!condition) failures.push(message); }
const summary = getRemaining280Summary();
const allowed = new Set(["not_audited", "not_started", "partial", "blocked", "needs_review", "passed", "failed"]);
check(remaining280AuditRecords.length === 280, "Expected exactly 280 audited stages.");
check(remaining280AuditRecords[0]?.stage === 441, "First audited stage must be 441.");
check(remaining280AuditRecords[remaining280AuditRecords.length - 1]?.stage === 720, "Last audited stage must be 720.");
check(remaining280AuditRecords.every((record, index) => record.stage === 441 + index), "Audited stages must be contiguous from 441 to 720.");
check(remaining280AuditRecords.every((record) => allowed.has(record.audit_status)), "Every audit status must be in the allowed pack status values.");
check(summary.summary.passed === 0, "Strict first pass should not mark stages passed without human/RBAC/test verification.");
check(summary.total_stages === 280, "Summary total must be 280.");
if (failures.length > 0) { console.error("Remaining 280 audit check failed:"); for (const failure of failures) console.error("- " + failure); process.exit(1); }
console.log("Remaining 280 audit check passed.");
console.log("Stages audited: " + remaining280AuditRecords.length);
console.log(JSON.stringify(summary.summary));

import { buildAutoQaBatchApprovalReport, writeAutoQaBatchApprovalReport } from "../src/modules/content/contentBatchApproval";

const report = buildAutoQaBatchApprovalReport();
const reportPath = writeAutoQaBatchApprovalReport(report);
console.log(JSON.stringify({
  reportPath,
  totalScanned: report.totalScanned,
  readyForPublish: report.readyForPublish,
  needsReview: report.needsReview,
  blocked: report.blocked,
  bySkill: report.bySkill,
  byRiskLevel: report.byRiskLevel,
  publishMode: report.publishMode,
}, null, 2));

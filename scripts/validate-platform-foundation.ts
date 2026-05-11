import { getAnswerKeyCoverageReport } from "../src/modules/question-bank/answerKeySystem";
import { buildContentQaSummary } from "../src/modules/review/contentReviewSystem";
import { getListeningQaDashboard } from "../src/modules/listening/contentSystem";
import { getProductionReadinessStatus } from "../src/modules/production/readiness";

const answerKeys = getAnswerKeyCoverageReport();
const content = buildContentQaSummary();
const listening = getListeningQaDashboard();
const readiness = getProductionReadinessStatus();

console.log(JSON.stringify({ answerKeys, content, listening, readiness }, null, 2));

if (readiness.payment_status !== "intentionally_excluded") {
  console.error("Payment must remain excluded from this implementation pass.");
  process.exit(1);
}

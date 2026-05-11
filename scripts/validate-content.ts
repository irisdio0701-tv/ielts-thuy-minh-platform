import { sampleContent } from "../src/modules/shared/sampleData";
import { isStudentVisible, validateRequiredFields } from "../src/modules/shared/contentLifecycle";

let publishedFailures = 0;
let blockedDrafts = 0;

for (const item of sampleContent) {
  const validation = validateRequiredFields(item);
  if (validation.ok) {
    console.log(item.id + ": ok");
    continue;
  }

  if (isStudentVisible(item)) {
    publishedFailures += 1;
    console.log(item.id + ": publish-blocking missing " + validation.missing.join(","));
    continue;
  }

  blockedDrafts += 1;
  console.log(
    item.id +
      ": blocked draft - missing " +
      validation.missing.join(",") +
      "; hidden from students until reviewer evidence and answer keys are complete",
  );
}

if (publishedFailures > 0) {
  console.error(`${publishedFailures} published content item(s) are missing required fields.`);
  process.exit(1);
}

console.log(`content validation summary: ${blockedDrafts} incomplete draft item(s) remain safely blocked from students.`);

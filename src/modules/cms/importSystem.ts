export type ImportFormat = "csv" | "xlsx" | "json" | "manual" | "bulk_paste";
export type ImportSkill = "reading" | "listening" | "writing" | "speaking" | "vocab";
export type ImportStatus = "uploaded" | "mapped" | "validated" | "imported_as_draft" | "pending_review" | "approved" | "published" | "failed" | "cancelled";

export type ImportBatch = {
  id: string;
  batch_name: string;
  uploaded_by: string;
  uploaded_at: string;
  format: ImportFormat;
  total_rows: number;
  successful_rows: number;
  failed_rows: number;
  status: ImportStatus;
  error_report_url?: string;
};

export type ImportValidationIssue = {
  row: number;
  field: string;
  severity: "warning" | "error" | "blocking";
  message: string;
};

export const importWorkflowSteps = [
  "Upload file",
  "Detect format",
  "Map columns",
  "Validate data",
  "Preview import",
  "Import as draft",
  "Review errors",
  "Submit for review",
  "Approve and publish",
  "Archive or reject invalid items",
];

export const requiredFieldsBySkill: Record<ImportSkill, string[]> = {
  reading: ["skill", "question_type", "passage_title", "passage_text", "question_prompt", "correct_answer", "explanation", "difficulty", "target_band"],
  listening: ["skill", "question_type", "audio_file_or_audio_url", "transcript", "question_prompt", "correct_answer", "explanation", "difficulty", "target_band"],
  writing: ["skill", "task_type", "module", "prompt", "minimum_word_count", "time_limit", "difficulty", "target_band"],
  speaking: ["skill", "part", "question_prompt", "preparation_time", "speaking_time", "difficulty", "target_band"],
  vocab: ["skill", "term", "part_of_speech", "english_definition", "example_sentence", "difficulty", "target_band"],
};

const validSkills = new Set(Object.keys(requiredFieldsBySkill));
const validBands = /^(4\.0|4\.5|5\.0|5\.5|6\.0|6\.5|7\.0|7\.5|8\.0|8\.5|9\.0)$/;
const validDifficulties = new Set(["easy", "medium", "hard", "high", "very_high", "mixed"]);
const objectiveSkills = new Set<ImportSkill>(["reading", "listening"]);

export function detectImportFormat(fileName: string): ImportFormat | null {
  if (/\.csv$/i.test(fileName)) return "csv";
  if (/\.xlsx$/i.test(fileName)) return "xlsx";
  if (/\.json$/i.test(fileName)) return "json";
  return null;
}

function value(row: Record<string, unknown>, field: string): string {
  const raw = row[field];
  return raw === undefined || raw === null ? "" : String(raw).trim();
}

function countBlanks(text: string): number {
  return (text.match(/_{3,}|\[\s*blank\s*\]|\{\s*blank\s*\}/gi) ?? []).length;
}

function countAnswers(answer: string): number {
  return answer
    .split(/\s*(?:\||,|;)\s*/g)
    .map((item) => item.trim())
    .filter(Boolean).length;
}

function normalizeSignature(row: Record<string, unknown>): string {
  return [
    value(row, "skill").toLowerCase(),
    value(row, "question_type").toLowerCase() || value(row, "task_type").toLowerCase() || value(row, "part").toLowerCase(),
    value(row, "passage_title").toLowerCase(),
    value(row, "question_prompt").toLowerCase() || value(row, "prompt").toLowerCase() || value(row, "term").toLowerCase(),
    value(row, "correct_answer").toLowerCase(),
  ]
    .join("::")
    .replace(/\s+/g, " ");
}

export function validateImportRow(row: Record<string, unknown>, rowNumber: number): ImportValidationIssue[] {
  const issues: ImportValidationIssue[] = [];
  const skill = value(row, "skill").toLowerCase() as ImportSkill;
  if (!validSkills.has(skill)) return [{ row: rowNumber, field: "skill", severity: "blocking", message: "Invalid or missing skill." }];

  for (const field of requiredFieldsBySkill[skill]) {
    const rowField = field === "audio_file_or_audio_url" ? value(row, "audio_file") || value(row, "audio_url") : value(row, field);
    if (!rowField) issues.push({ row: rowNumber, field, severity: "blocking", message: `${field} is required for ${skill}.` });
  }

  if (value(row, "target_band") && !validBands.test(value(row, "target_band"))) issues.push({ row: rowNumber, field: "target_band", severity: "error", message: "Target band must be a valid IELTS band from 4.0 to 9.0." });
  if (value(row, "difficulty") && !validDifficulties.has(value(row, "difficulty").toLowerCase())) issues.push({ row: rowNumber, field: "difficulty", severity: "error", message: "Difficulty must be easy, medium, hard, high, very_high, or mixed." });
  if (skill === "reading" && value(row, "passage_text").split(/\s+/).filter(Boolean).length < 180) issues.push({ row: rowNumber, field: "passage_text", severity: "error", message: "Reading passage is too short for IELTS-style practice." });
  if (skill === "listening" && !value(row, "audio_file") && !value(row, "audio_url")) issues.push({ row: rowNumber, field: "audio", severity: "blocking", message: "Listening import requires an audio file or audio URL." });
  if (skill === "listening" && value(row, "transcript").split(/\s+/).filter(Boolean).length < 60) issues.push({ row: rowNumber, field: "transcript", severity: "error", message: "Listening transcript is too short for reliable review." });
  if (skill === "writing" && value(row, "prompt").split(/\s+/).filter(Boolean).length < 12) issues.push({ row: rowNumber, field: "prompt", severity: "error", message: "Writing prompt is too short." });
  if (skill === "speaking" && value(row, "question_prompt").split(/\s+/).filter(Boolean).length < 4) issues.push({ row: rowNumber, field: "question_prompt", severity: "error", message: "Speaking prompt is too short." });
  if (/cambridge|ielts past paper|official ielts/i.test(value(row, "source_label"))) issues.push({ row: rowNumber, field: "source_label", severity: "blocking", message: "Suspicious copyrighted source label detected." });
  if (!value(row, "question_prompt") && skill !== "writing" && skill !== "vocab") issues.push({ row: rowNumber, field: "question_prompt", severity: "blocking", message: "Question prompt cannot be empty." });
  if (objectiveSkills.has(skill) && value(row, "explanation").length < 40) issues.push({ row: rowNumber, field: "explanation", severity: "warning", message: "Explanation is short; teacher review should improve it before publishing." });

  const blankCount = countBlanks(value(row, "question_prompt") || value(row, "prompt"));
  const answerCount = countAnswers(value(row, "correct_answer"));
  if (blankCount > 0 && answerCount > 0 && answerCount !== blankCount) issues.push({ row: rowNumber, field: "correct_answer", severity: "error", message: "Answer count does not match the number of blanks." });

  return issues;
}

export function buildImportPreview(rows: Record<string, unknown>[]) {
  const seen = new Map<string, number>();
  const rowReports = rows.map((row, index) => {
    const rowNumber = index + 1;
    const issues = validateImportRow(row, rowNumber);
    const signature = normalizeSignature(row);
    if (signature.replace(/:/g, "").trim()) {
      const firstSeen = seen.get(signature);
      if (firstSeen) {
        issues.push({ row: rowNumber, field: "duplicate", severity: "error", message: `Possible duplicate of row ${firstSeen}.` });
      } else {
        seen.set(signature, rowNumber);
      }
    }
    return { rowNumber, row, issues };
  });

  return {
    total_rows: rowReports.length,
    valid_rows: rowReports.filter((report) => !report.issues.some((issue) => issue.severity === "blocking" || issue.severity === "error")),
    invalid_rows: rowReports.filter((report) => report.issues.some((issue) => issue.severity === "blocking" || issue.severity === "error")),
    warnings: rowReports.flatMap((report) => report.issues.filter((issue) => issue.severity === "warning")),
    duplicate_detection: {
      method: "skill_type_prompt_passage_answer_signature",
      duplicate_count: rowReports.filter((report) => report.issues.some((issue) => issue.field === "duplicate")).length,
    },
    can_partial_import: true,
    dry_run_only: true,
  };
}

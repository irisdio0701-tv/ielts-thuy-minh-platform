import { createHash } from "crypto";
import { prisma } from "@/lib/prisma";
import {
  buildImportPreview,
  detectImportFormat,
  requiredFieldsBySkill,
  validateImportRow,
  type ImportFormat,
  type ImportSkill,
} from "@/modules/cms/importSystem";

type ImportRow = Record<string, unknown>;
const tableExistenceCache = new Map<string, boolean>();

export type ParsedImportPayload = {
  rows: ImportRow[];
  batchName: string;
  format: ImportFormat;
  sourceFileName?: string;
};

function textValue(row: ImportRow, field: string): string {
  const raw = row[field];
  return raw === undefined || raw === null ? "" : String(raw).trim();
}

async function tableExists(tableName: string) {
  const cached = tableExistenceCache.get(tableName);
  if (cached !== undefined) return cached;
  const rows = await prisma.$queryRawUnsafe<{ name: string }[]>(
    "SELECT name FROM sqlite_master WHERE type='table' AND name = ?",
    tableName,
  );
  const exists = rows.length > 0;
  tableExistenceCache.set(tableName, exists);
  return exists;
}

async function requireTable(tableName: string, purpose: string) {
  if (!(await tableExists(tableName))) {
    throw new Error(`${purpose} is not migrated yet. Run Prisma migrations before using CMS import writes.`);
  }
}

function numberValue(row: ImportRow, field: string): number | null {
  const raw = Number(textValue(row, field));
  return Number.isFinite(raw) ? raw : null;
}

function stableId(prefix: string, parts: string[]) {
  const hash = createHash("sha1").update(parts.join("::")).digest("hex").slice(0, 18);
  return `${prefix}_${hash}`;
}

function parseJsonRows(text: string): ImportRow[] {
  const parsed = JSON.parse(text) as unknown;
  const candidates =
    Array.isArray(parsed)
      ? parsed
      : typeof parsed === "object" && parsed
        ? (parsed as { rows?: unknown; items?: unknown; questions?: unknown }).rows ??
          (parsed as { items?: unknown }).items ??
          (parsed as { questions?: unknown }).questions
        : null;

  if (!Array.isArray(candidates)) throw new Error("JSON import must be an array or an object with rows/items/questions.");
  return candidates.filter((row): row is ImportRow => typeof row === "object" && row !== null && !Array.isArray(row));
}

function parseCsvRows(text: string): ImportRow[] {
  const rows: string[][] = [];
  let current = "";
  let row: string[] = [];
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];

    if (char === '"' && quoted && next === '"') {
      current += '"';
      index += 1;
      continue;
    }

    if (char === '"') {
      quoted = !quoted;
      continue;
    }

    if (char === "," && !quoted) {
      row.push(current.trim());
      current = "";
      continue;
    }

    if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") index += 1;
      row.push(current.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      current = "";
      continue;
    }

    current += char;
  }

  row.push(current.trim());
  if (row.some(Boolean)) rows.push(row);
  const [headers = [], ...dataRows] = rows;
  const normalizedHeaders = headers.map((header) => header.trim());
  if (normalizedHeaders.length === 0) return [];

  return dataRows.map((values) =>
    Object.fromEntries(normalizedHeaders.map((header, index) => [header, values[index] ?? ""])),
  );
}

function parseRowsByFormat(text: string, format: ImportFormat): ImportRow[] {
  if (format === "json") return parseJsonRows(text);
  if (format === "csv" || format === "bulk_paste") {
    try {
      return parseJsonRows(text);
    } catch {
      return parseCsvRows(text);
    }
  }
  throw new Error("XLSX parsing is not enabled in this deployment. Convert the sheet to CSV or JSON before import.");
}

export async function parseImportRequest(request: Request): Promise<ParsedImportPayload> {
  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const rows = Array.isArray(body.rows) ? body.rows : Array.isArray(body.items) ? body.items : body;
    if (!Array.isArray(rows)) throw new Error("Submit an array of mapped import rows.");
    return {
      rows: rows.filter((row): row is ImportRow => typeof row === "object" && row !== null && !Array.isArray(row)),
      batchName: typeof body.batchName === "string" && body.batchName.trim() ? body.batchName.trim() : "Manual JSON import",
      format: (typeof body.format === "string" ? body.format : "json") as ImportFormat,
    };
  }

  const formData = await request.formData();
  const batchNameValue = formData.get("batchName");
  const batchName = typeof batchNameValue === "string" && batchNameValue.trim() ? batchNameValue.trim() : "CMS import batch";
  const pastedRows = formData.get("bulkRows");
  const file = formData.get("file");

  if (typeof pastedRows === "string" && pastedRows.trim()) {
    return {
      rows: parseRowsByFormat(pastedRows, "bulk_paste"),
      batchName,
      format: "bulk_paste",
    };
  }

  if (file instanceof File) {
    const sourceFileName = file.name;
    const detected = detectImportFormat(sourceFileName);
    if (!detected) throw new Error("Unsupported file type. Upload CSV, JSON, or XLSX after enabling an XLSX parser.");
    const text = await file.text();
    return {
      rows: parseRowsByFormat(text, detected),
      batchName,
      format: detected,
      sourceFileName,
    };
  }

  throw new Error("Upload a CSV/JSON file or paste mapped import rows.");
}

export async function listImportBatches(limit = 20) {
  if (!(await tableExists("ProdImportBatch"))) return [];
  return prisma.prodImportBatch.findMany({
    orderBy: { uploadedAt: "desc" },
    take: limit,
    select: {
      id: true,
      batchName: true,
      uploadedBy: true,
      uploadedAt: true,
      format: true,
      totalRows: true,
      successfulRows: true,
      failedRows: true,
      status: true,
      errorReport: true,
      metadataJson: true,
    },
  });
}

export async function createImportPreviewBatch(input: ParsedImportPayload, uploadedBy: string) {
  await requireTable("ProdImportBatch", "Import batch storage");
  const preview = buildImportPreview(input.rows);
  const status = preview.invalid_rows.length > 0 ? "validated_with_errors" : "validated";
  const batch = await prisma.prodImportBatch.create({
    data: {
      batchName: input.batchName,
      uploadedBy,
      format: input.format,
      totalRows: preview.total_rows,
      successfulRows: preview.valid_rows.length,
      failedRows: preview.invalid_rows.length,
      status,
      errorReport: preview.invalid_rows.length > 0 ? JSON.stringify(preview.invalid_rows.slice(0, 200)) : null,
      metadataJson: JSON.stringify({
        sourceFileName: input.sourceFileName ?? null,
        warnings: preview.warnings,
        duplicate_detection: preview.duplicate_detection,
        can_partial_import: preview.can_partial_import,
        dry_run_only: false,
      }),
    },
  });
  return { batch, preview };
}

function parseOptions(row: ImportRow) {
  const optionsJson = textValue(row, "options");
  if (!optionsJson) return [];
  try {
    const parsed = JSON.parse(optionsJson) as unknown;
    if (Array.isArray(parsed)) {
      return parsed.map((item, index) => {
        if (typeof item === "string") return { optionKey: String.fromCharCode(65 + index), optionText: item };
        const option = item as Record<string, unknown>;
        return {
          optionKey: textValue(option, "key") || textValue(option, "optionKey") || String.fromCharCode(65 + index),
          optionText: textValue(option, "text") || textValue(option, "optionText"),
        };
      });
    }
  } catch {
    return optionsJson
      .split(/\s*(?:\||;)\s*/g)
      .filter(Boolean)
      .map((optionText, index) => ({ optionKey: String.fromCharCode(65 + index), optionText }));
  }
  return [];
}

async function ensureReadingPassage(row: ImportRow, actorId: string) {
  const passageText = textValue(row, "passage_text");
  if (!passageText) return null;
  const title = textValue(row, "passage_title") || "Imported Reading Passage";
  const id = stableId("reading_passage", [title, passageText]);
  const existing = await prisma.prodReadingPassage.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    const words = passageText.split(/\s+/).filter(Boolean).length;
    await prisma.prodReadingPassage.create({
      data: {
        id,
        title,
        passageText,
        module: textValue(row, "module") || "Academic",
        section: textValue(row, "section") || "Section 1",
        wordCount: words,
        readabilityScore: Math.max(30, Math.min(90, 100 - Math.round(words / 20))),
        topic: textValue(row, "topic") || null,
        subtopic: textValue(row, "subtopic") || null,
        targetBand: numberValue(row, "target_band"),
        difficulty: textValue(row, "difficulty") || "medium",
        sourceType: "cms_import",
        reviewStatus: "draft",
        createdBy: actorId,
        copyrightStatus: "needs_review",
      },
    });
  }
  return id;
}

async function ensureListeningAudio(row: ImportRow, actorId: string) {
  const audioUrl = textValue(row, "audio_url") || textValue(row, "audio_file");
  const transcript = textValue(row, "transcript");
  if (!audioUrl && !transcript) return null;
  const title = textValue(row, "title") || textValue(row, "question_prompt").slice(0, 80) || "Imported Listening Audio";
  const id = stableId("listening_audio", [title, audioUrl, transcript]);
  const existing = await prisma.prodListeningAudio.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    await prisma.prodListeningAudio.create({
      data: {
        id,
        title,
        audioUrl: audioUrl || null,
        audioDuration: numberValue(row, "audio_duration_seconds"),
        speakerCount: numberValue(row, "speaker_count") ?? 1,
        accentType: textValue(row, "accent") || "neutral international English",
        section: textValue(row, "section") || "Part 1",
        difficulty: textValue(row, "difficulty") || "medium",
        targetBand: numberValue(row, "target_band"),
        sourceType: "cms_import",
        reviewStatus: "draft",
        createdBy: actorId,
        copyrightStatus: "needs_review",
      },
    });
  }

  if (transcript) {
    const transcriptExists = await prisma.prodListeningTranscript.findFirst({ where: { audioId: id }, select: { id: true } });
    if (!transcriptExists) {
      await prisma.prodListeningTranscript.create({ data: { audioId: id, transcript, editedBy: actorId } });
    }
  }
  return id;
}

async function createSkillSpecificContent(row: ImportRow, skill: ImportSkill, actorId: string) {
  if (skill === "reading") return { passageId: await ensureReadingPassage(row, actorId), audioId: null, writingTaskId: null, speakingQuestionId: null };
  if (skill === "listening") return { passageId: null, audioId: await ensureListeningAudio(row, actorId), writingTaskId: null, speakingQuestionId: null };
  if (skill === "writing") {
    const prompt = textValue(row, "prompt");
    const taskType = textValue(row, "task_type") || "Task 2";
    const id = stableId("writing_task", [taskType, prompt]);
    const existing = await prisma.prodWritingTask.findUnique({ where: { id }, select: { id: true } });
    if (!existing) {
      await prisma.prodWritingTask.create({
        data: {
          id,
          taskType,
          module: textValue(row, "module") || "Academic",
          prompt,
          visualUrl: textValue(row, "visual_url") || null,
          targetBand: numberValue(row, "target_band"),
          difficulty: textValue(row, "difficulty") || "medium",
          timeLimit: numberValue(row, "time_limit") ?? 40,
          minimumWordCount: numberValue(row, "minimum_word_count") ?? 250,
          recommendedWordCount: numberValue(row, "recommended_word_count") ?? 280,
          reviewStatus: "draft",
          sourceType: "cms_import",
          createdBy: actorId,
        },
      });
    }
    return { passageId: null, audioId: null, writingTaskId: id, speakingQuestionId: null };
  }
  if (skill === "speaking") {
    const prompt = textValue(row, "question_prompt");
    const part = textValue(row, "part") || "Part 1";
    const id = stableId("speaking_question", [part, prompt]);
    const existing = await prisma.prodSpeakingQuestion.findUnique({ where: { id }, select: { id: true } });
    if (!existing) {
      await prisma.prodSpeakingQuestion.create({
        data: {
          id,
          part,
          questionPrompt: prompt,
          preparationTime: numberValue(row, "preparation_time") ?? 0,
          speakingTime: numberValue(row, "speaking_time") ?? 60,
          difficulty: textValue(row, "difficulty") || "medium",
          targetBand: numberValue(row, "target_band"),
          reviewStatus: "draft",
          sourceType: "cms_import",
          createdBy: actorId,
        },
      });
    }
    return { passageId: null, audioId: null, writingTaskId: null, speakingQuestionId: id };
  }
  return { passageId: null, audioId: null, writingTaskId: null, speakingQuestionId: null };
}

export async function importRowsAsDraft(input: ParsedImportPayload & { skill: ImportSkill }, actorId: string) {
  await requireTable("ProdImportBatch", "Import batch storage");
  await requireTable("ProdQuestionBankItem", "Question bank draft storage");
  const batch = await prisma.prodImportBatch.create({
    data: {
      batchName: input.batchName,
      uploadedBy: actorId,
      format: input.format,
      totalRows: input.rows.length,
      status: "importing_as_draft",
      metadataJson: JSON.stringify({ sourceFileName: input.sourceFileName ?? null, skill: input.skill }),
    },
  });

  const importedIds: string[] = [];
  const failedRows: { row: number; issues: ReturnType<typeof validateImportRow> }[] = [];

  for (const [index, row] of input.rows.entries()) {
    const rowNumber = index + 1;
    const issues = validateImportRow(row, rowNumber);
    const rowSkill = textValue(row, "skill").toLowerCase();
    if (rowSkill !== input.skill) {
      issues.push({ row: rowNumber, field: "skill", severity: "blocking", message: `Row skill must be ${input.skill}.` });
    }
    if (issues.some((issue) => issue.severity === "blocking" || issue.severity === "error")) {
      failedRows.push({ row: rowNumber, issues });
      continue;
    }

    const prompt = textValue(row, "question_prompt") || textValue(row, "prompt") || textValue(row, "term");
    const questionType = textValue(row, "question_type") || textValue(row, "task_type") || textValue(row, "part") || "imported_item";
    const questionId = stableId("cms_question", [input.skill, questionType, prompt, textValue(row, "correct_answer")]);
    const existing = await prisma.prodQuestionBankItem.findUnique({ where: { id: questionId }, select: { id: true } });
    if (existing) {
      failedRows.push({
        row: rowNumber,
        issues: [{ row: rowNumber, field: "duplicate", severity: "error", message: "A matching imported question already exists." }],
      });
      continue;
    }

    const links = await createSkillSpecificContent(row, input.skill, actorId);
    await prisma.prodQuestionBankItem.create({
      data: {
        id: questionId,
        skill: input.skill,
        questionType,
        module: textValue(row, "module") || null,
        prompt,
        blanksJson: "[]",
        passageId: links.passageId,
        audioId: links.audioId,
        writingTaskId: links.writingTaskId,
        speakingQuestionId: links.speakingQuestionId,
        explanation: textValue(row, "explanation") || null,
        difficulty: textValue(row, "difficulty") || "medium",
        targetBand: numberValue(row, "target_band"),
        reviewStatus: "draft",
        publishStatus: "draft",
        sourceType: "cms_import",
        createdBy: actorId,
      },
    });

    for (const [optionIndex, option] of parseOptions(row).entries()) {
      if (option.optionText) {
        await prisma.prodQuestionOption.create({
          data: { questionId, optionKey: option.optionKey, optionText: option.optionText, sortOrder: optionIndex },
        });
      }
    }

    const answer = textValue(row, "correct_answer");
    if (answer && ["reading", "listening"].includes(input.skill)) {
      await prisma.prodAnswerKey.create({
        data: {
          questionId,
          correctAnswer: answer,
          acceptedAnswersJson: JSON.stringify(
            answer
              .split(/\s*(?:\||;)\s*/g)
              .map((item) => item.trim())
              .filter(Boolean),
          ),
          explanation: textValue(row, "explanation") || "Imported answer key requires teacher verification before publication.",
          answerSource: "cms_import",
          verificationStatus: "auto_generated",
          internalReviewerNote: "Imported through CMS. Teacher/admin verification is required before publishing.",
        },
      });
    }

    importedIds.push(questionId);
  }

  await prisma.prodImportBatch.update({
    where: { id: batch.id },
    data: {
      successfulRows: importedIds.length,
      failedRows: failedRows.length,
      status: failedRows.length > 0 ? "imported_as_draft_with_errors" : "imported_as_draft",
      errorReport: failedRows.length > 0 ? JSON.stringify(failedRows.slice(0, 200)) : null,
      metadataJson: JSON.stringify({
        sourceFileName: input.sourceFileName ?? null,
        skill: input.skill,
        importedQuestionIds: importedIds.slice(0, 500),
      }),
    },
  });

  await prisma.prodAuditLog.create({
    data: {
      actorId,
      action: "cms_import_as_draft",
      entityType: "ProdImportBatch",
      entityId: batch.id,
      newStatus: failedRows.length > 0 ? "imported_as_draft_with_errors" : "imported_as_draft",
      reviewerComments: `Imported ${importedIds.length} ${input.skill} row(s) as draft.`,
      payloadJson: JSON.stringify({ importedIds, failedRows }),
    },
  });

  return { batchId: batch.id, importedIds, failedRows };
}

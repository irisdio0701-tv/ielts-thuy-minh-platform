import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import type { Skill } from "@/modules/shared/types";
import { validateImportRecord } from "./validators";
export async function* readJsonl(filePath: string) { const stream = createInterface({ input: createReadStream(filePath, { encoding: "utf8" }), crlfDelay: Infinity }); for await (const line of stream) { const trimmed = line.trim(); if (!trimmed) continue; yield JSON.parse(trimmed) as Record<string, unknown>; } }
export async function importJsonlDrafts(skill: Skill, filePath: string, onRecord: (record: Record<string, unknown>) => Promise<void> | void) { let count = 0; let failed = 0; for await (const record of readJsonl(filePath)) { const validation = validateImportRecord(skill, record); if (!validation.ok) { failed += 1; continue; } await onRecord({ ...record, publication_status: "draft_for_human_review", review_status: "draft_for_human_review" }); count += 1; } return { imported: count, failed, status: "draft_for_human_review" }; }

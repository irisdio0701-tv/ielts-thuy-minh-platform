import { existsSync } from "node:fs";
import { join } from "node:path";
import { importJsonlDrafts } from "../src/modules/importers/streamingImporter";
import type { Skill } from "../src/modules/shared/types";
const skill = process.argv[2] ?? "all";
const importRoot = process.env.CONTENT_IMPORT_ROOT ?? "./data/imports";
const files: Record<Skill, string> = { reading: "reading/ielts_reading_questions_1000.jsonl", listening: "listening/ielts_listening_questions_1000.jsonl", writing: "writing/ielts_writing_prompts_5000.jsonl", speaking: "speaking/ielts_speaking_topic_sets_10000.jsonl", vocab: "vocab/ielts_vocab_seed_30000.jsonl" };
const skills = skill === "all" ? Object.keys(files) as Skill[] : [skill as Skill];
for (const currentSkill of skills) { const filePath = join(importRoot, files[currentSkill]); if (!existsSync(filePath)) { console.log("[skip] " + currentSkill + ": " + filePath + " not found"); continue; } const result = await importJsonlDrafts(currentSkill, filePath, async () => {}); console.log("[imported] " + currentSkill, result); }

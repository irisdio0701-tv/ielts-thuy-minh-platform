import { existsSync } from "fs";
import { codexPromptIndex, codexPromptAnalysis, codexPromptDomains, codexPromptModes, CODEX_PROMPT_JSONL_PATH, CODEX_PROMPT_CSV_INDEX_PATH, CODEX_PROMPT_CHUNK_DIR } from "../src/modules/codexPrompts/promptLibraryData";
const failures: string[] = [];
function check(condition: boolean, message: string) { if (!condition) failures.push(message); }
check(codexPromptIndex.length === 1000, "Expected 1000 prompt index records.");
check(codexPromptAnalysis.prompt_count === 1000, "Analysis prompt_count must be 1000.");
check(codexPromptAnalysis.total_word_count >= 900000, "Total word count must be at least 900k.");
check(codexPromptDomains.length === 13, "Expected 13 prompt domains.");
check(codexPromptModes.length === 4, "Expected 4 prompt modes.");
check(codexPromptModes.every((mode) => Number(mode.count) === 250), "Each mode should have 250 prompts.");
check(codexPromptIndex[0]?.number === 1 && codexPromptIndex[999]?.number === 1000, "Prompt numbers must run 1-1000.");
check(existsSync(CODEX_PROMPT_JSONL_PATH), "JSONL source file must exist in D storage.");
check(existsSync(CODEX_PROMPT_CSV_INDEX_PATH), "CSV index source file must exist in D storage.");
check(existsSync(CODEX_PROMPT_CHUNK_DIR), "Chunk directory must exist in D storage.");
if (failures.length > 0) { console.error("Codex prompt library check failed:"); for (const failure of failures) console.error("- " + failure); process.exit(1); }
console.log("Codex prompt library check passed.");
console.log("Prompts: " + codexPromptIndex.length);
console.log("Words: " + codexPromptAnalysis.total_word_count);
console.log("Domains: " + codexPromptDomains.length);
console.log("Modes: " + codexPromptModes.length);

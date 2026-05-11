# IELTS TRANG ANH 1000 detailed Codex prompts handoff

## Integrated pack

- ielts_minh_anh_1000_detailed_codex_prompts_900k_words_v1.zip

## What was added

- Compact prompt index module with 1000 prompt metadata records.
- Analysis summary for 1,636,778 prompt words across 13 domains.
- Admin prompt library pages for summary, domains, modes, full prompt index, and prompt metadata detail.
- API endpoints for prompt summary, index, domains, and full prompt retrieval by prompt number.
- Source pack stored on D drive under IELTS AI PLATFORM STORAGE.

## Important usage rule

Do not paste all 1000 prompts into Codex at once. Choose a domain, mode, prompt number, or codex_ready chunk and run small batches.

## Key routes

- /admin/codex-prompts
- /admin/codex-prompts/domains
- /admin/codex-prompts/modes
- /admin/codex-prompts/prompts
- /admin/codex-prompts/prompts/[number]

## Key APIs

- /api/admin/codex-prompts/summary
- /api/admin/codex-prompts/index
- /api/admin/codex-prompts/domains
- /api/admin/codex-prompts/prompts/[number]


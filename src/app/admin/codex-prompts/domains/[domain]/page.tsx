import { CodexPromptHero, CodexPromptTable } from "@/components/CodexPromptLibraryCards";
import { getCodexPromptsByDomain } from "@/modules/codexPrompts/promptLibraryData";
export default function Page({ params }: { params: { domain: string } }) { const domain = decodeURIComponent(params.domain); const prompts = getCodexPromptsByDomain(domain); return <><CodexPromptHero title={domain} description={`Prompt list for ${domain}. Run one prompt or a small chunk at a time.`} /><CodexPromptTable prompts={prompts} /></>; }

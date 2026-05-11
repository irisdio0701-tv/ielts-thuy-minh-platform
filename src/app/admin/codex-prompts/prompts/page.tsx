import { CodexPromptHero, CodexPromptTable } from "@/components/CodexPromptLibraryCards";
import { codexPromptIndex } from "@/modules/codexPrompts/promptLibraryData";
export default function Page() { return <><CodexPromptHero title="All 1000 prompt index" description="Metadata index for every detailed prompt. Full prompt text stays in the stored source pack and is available through the prompt API." /><CodexPromptTable prompts={codexPromptIndex} /></>; }

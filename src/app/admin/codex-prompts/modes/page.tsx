import { CodexPromptHero, CodexPromptTable } from "@/components/CodexPromptLibraryCards";
import { codexPromptModes } from "@/modules/codexPrompts/promptLibraryData";
export default function Page() { return <><CodexPromptHero title="Prompt modes" description="The pack balances Build, Audit, Optimize, and Test modes for controlled implementation work." />{codexPromptModes.map((mode) => <section className="panel" style={{ marginTop: 18 }} key={mode.mode}><h2>{mode.mode}: {mode.count}</h2><CodexPromptTable prompts={mode.prompts.slice(0, 20)} /></section>)}</>; }

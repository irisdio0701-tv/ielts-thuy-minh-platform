import Link from "next/link";
import { CodexPromptHero } from "@/components/CodexPromptLibraryCards";
import { codexPromptDomains } from "@/modules/codexPrompts/promptLibraryData";
export default function Page() { return <><CodexPromptHero title="Prompt domains" description="Choose a domain first, then use Build/Audit/Optimize/Test prompts in small controlled batches." /><section className="grid grid-3">{codexPromptDomains.map((domain) => <Link className="card" href={`/admin/codex-prompts/domains/${encodeURIComponent(domain.domain)}`} key={domain.domain}><h3>{domain.domain}</h3><p>{domain.count} prompts</p><p>{domain.word_count.toLocaleString()} words</p></Link>)}</section></>; }

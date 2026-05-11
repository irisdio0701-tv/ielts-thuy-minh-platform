import { runGenerateMaxMocks } from "./lib/mockGeneration";

function hasArg(name: string) {
  return process.argv.includes(name);
}

function numberArg(name: string) {
  const raw = process.argv.find((arg) => arg.startsWith(`${name}=`));
  if (!raw) return undefined;
  const value = Number(raw.split("=").slice(1).join("="));
  return Number.isFinite(value) && value > 0 ? value : undefined;
}

function stringArg(name: string) {
  const raw = process.argv.find((arg) => arg.startsWith(`${name}=`));
  return raw ? raw.split("=").slice(1).join("=") : undefined;
}

async function main() {
  const result = await runGenerateMaxMocks({
    apply: hasArg("--apply"),
    includeDrafts: hasArg("--include-drafts"),
    publishableOnly: hasArg("--publishable-only"),
    publish: hasArg("--publish"),
    limit: numberArg("--limit"),
    source: stringArg("--source"),
  });
  console.log(JSON.stringify({
    dryRun: !hasArg("--apply"),
    selectedMocks: result.selected.length,
    resultCount: result.results.length,
    learnerVisible: result.results.filter((entry) => entry.learnerVisible).length,
    report: "reports/mock-generation/generated.md",
  }, null, 2));
}

main().catch(async (error) => {
  console.error(error);
  process.exit(1);
});


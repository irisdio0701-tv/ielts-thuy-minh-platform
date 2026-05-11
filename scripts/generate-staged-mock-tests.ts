import { runStagedMockGeneration } from "./lib/stagedMockGeneration";

function hasArg(name: string) {
  return process.argv.includes(name);
}

function getNumberArg(name: string) {
  const equals = process.argv.find((arg) => arg.startsWith(`${name}=`));
  if (equals) {
    const value = Number(equals.split("=").slice(1).join("="));
    return Number.isFinite(value) && value > 0 ? value : undefined;
  }
  const index = process.argv.indexOf(name);
  if (index >= 0) {
    const value = Number(process.argv[index + 1]);
    return Number.isFinite(value) && value > 0 ? value : undefined;
  }
  return undefined;
}

async function main() {
  const result = await runStagedMockGeneration({
    apply: hasArg("--apply"),
    max: hasArg("--max"),
    limit: getNumberArg("--limit"),
  });
  console.log(JSON.stringify({
    dryRun: !hasArg("--apply"),
    selected: result.selected.length,
    results: result.results.length,
    learnerVisible: result.results.filter((row) => row.learnerVisible).length,
    report: "reports/mock-generation/staged-generated.md",
  }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});


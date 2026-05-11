const { spawnSync } = require("node:child_process");

const result = spawnSync("npx", ["tsx", "scripts/test-google-tts-ielts.ts"], {
  cwd: process.cwd(),
  stdio: "inherit",
  shell: process.platform === "win32",
});

process.exit(result.status || 0);

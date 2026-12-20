import { executeTests, type RunnerMode } from "./test-orchestrator.js";

function parseArgs(argv: string[]): { mode: RunnerMode; projectId: string; headless?: boolean } {
  const [rawMode, ...rest] = argv;
  const validModes: RunnerMode[] = ["all", "unit", "integration", "e2e", "report"];
  const mode: RunnerMode = validModes.includes(rawMode as RunnerMode) ? (rawMode as RunnerMode) : "all";

  let projectId = "";
  let headless: boolean | undefined;

  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (arg === "--project" && rest[i + 1]) {
      projectId = rest[i + 1];
      i += 1;
    } else if (arg.startsWith("--project=")) {
      projectId = arg.slice("--project=".length);
    } else if (arg === "--headless") {
      headless = true;
    } else if (arg === "--headed") {
      headless = false;
    }
  }

  if (!projectId) {
    console.error("Usage: npm test -- --project <project-id> [--headless|--headed]");
    process.exit(1);
  }

  return { mode, projectId, headless };
}

async function main(): Promise<void> {
  const { mode, projectId, headless } = parseArgs(process.argv.slice(2));
  const exitCode = await executeTests({ mode, projectId, headless });
  process.exit(exitCode);
}

main().catch((err) => {
  console.error("[runner] Fatal error:", err instanceof Error ? err.message : err);
  process.exit(1);
});

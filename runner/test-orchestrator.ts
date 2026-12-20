import fs from "node:fs";
import path from "node:path";
import { resolveHeadless } from "../shared/config.js";
import type { CategoryResult, ExecutionSummary } from "../shared/types.js";
import { runE2ETests } from "./e2e-runner.js";
import { runIntegrationTests } from "./integration-runner.js";
import { loadProject } from "./project-loader.js";
import { generateReports, printConsoleSummary } from "./report-manager.js";
import { runUnitTests } from "./unit-runner.js";

export type RunnerMode = "all" | "unit" | "integration" | "e2e" | "report";

export interface RunOptions {
  projectId: string;
  mode: RunnerMode;
  headless?: boolean;
}

export async function executeTests(options: RunOptions): Promise<number> {
  const { config, paths } = loadProject(options.projectId);
  const headless = resolveHeadless(config.headless, options.headless);

  if (options.mode === "report") {
    const summaryPath = path.join(paths.reportsDir, "summary.json");
    if (fs.existsSync(summaryPath)) {
      const existing = JSON.parse(fs.readFileSync(summaryPath, "utf-8")) as ExecutionSummary;
      const refreshed = generateReports(config, paths, existing.categories, headless);
      printConsoleSummary(refreshed, paths.reportsDir);
      return refreshed.overall.failed > 0 ? 1 : 0;
    }
    const empty = generateReports(config, paths, [], headless);
    printConsoleSummary(empty, paths.reportsDir);
    return 0;
  }

  const results: CategoryResult[] = [];

  if (options.mode === "all" || options.mode === "unit") {
    results.push(await runUnitTests(paths, config));
  }
  if (options.mode === "all" || options.mode === "integration") {
    results.push(await runIntegrationTests(paths, config));
  }
  if (options.mode === "all" || options.mode === "e2e") {
    results.push(await runE2ETests(config, paths, options.headless));
  }

  const summary = generateReports(config, paths, results, headless);
  printConsoleSummary(summary, paths.reportsDir);

  return summary.overall.failed > 0 ? 1 : 0;
}

import type { CategoryResult, ProjectConfig, ProjectPaths } from "../shared/types.js";
import { runVitestCategory } from "./vitest-helper.js";

export async function runIntegrationTests(paths: ProjectPaths, config?: ProjectConfig): Promise<CategoryResult> {
  console.log(`\n=== Running Integration Tests (${paths.integrationDir}) ===`);
  return runVitestCategory("integration", paths, config);
}

import type { CategoryResult, ProjectConfig, ProjectPaths } from "../shared/types.js";
import { runVitestCategory } from "./vitest-helper.js";

export async function runUnitTests(paths: ProjectPaths, config?: ProjectConfig): Promise<CategoryResult> {
  console.log(`\n=== Running Unit Tests (${paths.unitDir}) ===`);
  return runVitestCategory("unit", paths, config);
}

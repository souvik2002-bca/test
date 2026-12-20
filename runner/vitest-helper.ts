import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { TEST_ROOT } from "../shared/config.js";
import type { CategoryResult, ProjectConfig, ProjectPaths } from "../shared/types.js";
import { hasFilesWithExt } from "./project-loader.js";

interface VitestJsonReport {
  numTotalTests: number;
  numPassedTests: number;
  numFailedTests: number;
  numPendingTests: number;
  numTodoTests?: number;
  startTime?: number;
  testResults?: Array<{
    name: string;
    status: string;
    startTime?: number;
    endTime?: number;
    assertionResults?: Array<{
      fullName: string;
      title: string;
      status: string;
      duration?: number;
      failureMessages?: string[];
    }>;
  }>;
}

export async function runVitestCategory(
  category: "unit" | "integration",
  paths: ProjectPaths,
  config?: ProjectConfig
): Promise<CategoryResult> {
  const targetDir = category === "unit" ? paths.unitDir : paths.integrationDir;
  const reportDir = path.join(paths.reportsDir, category);
  fs.mkdirSync(reportDir, { recursive: true });
  const jsonReportPath = path.join(reportDir, `${category}-results.json`);

  if (!hasFilesWithExt(targetDir, [".test.ts", ".test.tsx", ".test.js", ".test.jsx", ".spec.ts", ".spec.tsx"])) {
    return {
      category,
      total: 0,
      passed: 0,
      failed: 0,
      skipped: 0,
      durationMs: 0,
      status: "skipped",
      reportPath: jsonReportPath,
    };
  }

  const vitestBin = path.join(TEST_ROOT, "node_modules", "vitest", "vitest.mjs");
  const setupFile = path.join(TEST_ROOT, "runner", "vitest.setup.ts");
  const tempConfigPath = path.join(reportDir, `vitest.${category}.config.mjs`);

  const targetAliases: Record<string, string> = {};
  if (config?.projectPath && config.aliases) {
    for (const [aliasKey, aliasTarget] of Object.entries(config.aliases)) {
      targetAliases[aliasKey] = path.resolve(config.projectPath, aliasTarget);
    }
  }

  const configContent = `
import path from "node:path";
export default {
  test: {
    root: ${JSON.stringify(targetDir)},
    environment: "jsdom",
    globals: true,
    setupFiles: [${JSON.stringify(setupFile)}],
    include: ["**/*.{test,spec}.{ts,tsx,js,jsx}"],
  },
  resolve: {
    alias: {
      "@testing-library/react": path.resolve(${JSON.stringify(TEST_ROOT)}, "node_modules/@testing-library/react"),
      "@testing-library/user-event": path.resolve(${JSON.stringify(TEST_ROOT)}, "node_modules/@testing-library/user-event"),
      "@testing-library/jest-dom": path.resolve(${JSON.stringify(TEST_ROOT)}, "node_modules/@testing-library/jest-dom"),
      "react": path.resolve(${JSON.stringify(TEST_ROOT)}, "node_modules/react"),
      "react-dom": path.resolve(${JSON.stringify(TEST_ROOT)}, "node_modules/react-dom"),
      ...${JSON.stringify(targetAliases)}
    }
  }
};
`;
  fs.writeFileSync(tempConfigPath, configContent, "utf-8");

  const startMs = Date.now();
  const proc = spawnSync(
    process.execPath,
    [
      vitestBin,
      "run",
      "--config",
      tempConfigPath,
      "--reporter=default",
      "--reporter=json",
      `--outputFile=${jsonReportPath}`,
    ],
    {
      cwd: TEST_ROOT,
      stdio: "inherit",
      env: { ...process.env, NODE_ENV: "test" },
    }
  );
  const durationMs = Date.now() - startMs;

  if (fs.existsSync(jsonReportPath)) {
    const data = JSON.parse(fs.readFileSync(jsonReportPath, "utf-8")) as VitestJsonReport;
    const total = data.numTotalTests ?? 0;
    const passed = data.numPassedTests ?? 0;
    const failed = data.numFailedTests ?? 0;
    const skipped = (data.numPendingTests ?? 0) + (data.numTodoTests ?? 0);

    return {
      category,
      total,
      passed,
      failed,
      skipped,
      durationMs,
      status: failed > 0 || proc.status !== 0 ? "failed" : "passed",
      reportPath: jsonReportPath,
    };
  }

  return {
    category,
    total: 0,
    passed: 0,
    failed: proc.status !== 0 ? 1 : 0,
    skipped: 0,
    durationMs,
    status: proc.status !== 0 ? "failed" : "passed",
    reportPath: jsonReportPath,
    error: proc.status !== 0 ? `Vitest exited with code ${proc.status}` : undefined,
  };
}

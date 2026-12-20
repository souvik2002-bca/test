import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { TEST_ROOT, resolveHeadless } from "../shared/config.js";
import type { CategoryResult, ProjectConfig, ProjectPaths } from "../shared/types.js";
import { hasFilesWithExt } from "./project-loader.js";
import { ensureServerRunning, type ManagedServer } from "./server-manager.js";

interface CucumberScenarioElement {
  type?: string;
  steps?: Array<{
    result?: { status?: string; duration?: number; error_message?: string };
  }>;
}

interface CucumberFeature {
  elements?: CucumberScenarioElement[];
}

function parseCucumberJson(jsonPath: string): { total: number; passed: number; failed: number; skipped: number } {
  if (!fs.existsSync(jsonPath)) {
    return { total: 0, passed: 0, failed: 0, skipped: 0 };
  }
  const raw = fs.readFileSync(jsonPath, "utf-8").trim();
  if (!raw) return { total: 0, passed: 0, failed: 0, skipped: 0 };
  const features = JSON.parse(raw) as CucumberFeature[];
  let total = 0;
  let passed = 0;
  let failed = 0;
  let skipped = 0;

  for (const feature of features) {
    for (const el of feature.elements ?? []) {
      if (el.type === "background") continue;
      total += 1;
      const statuses = (el.steps ?? []).map((s) => s.result?.status ?? "skipped");
      if (statuses.some((s) => s === "failed" || s === "ambiguous" || s === "undefined")) {
        failed += 1;
      } else if (statuses.length > 0 && statuses.every((s) => s === "passed")) {
        passed += 1;
      } else {
        skipped += 1;
      }
    }
  }
  return { total, passed, failed, skipped };
}

export async function runE2ETests(
  config: ProjectConfig,
  paths: ProjectPaths,
  cliHeadless?: boolean
): Promise<CategoryResult> {
  console.log(`\n=== Running E2E Tests (${paths.root}) ===`);
  const reportDir = path.join(paths.reportsDir, "e2e");
  const screenshotsDir = path.join(paths.reportsDir, "screenshots");
  const tracesDir = path.join(reportDir, "traces");
  const videosDir = path.join(reportDir, "videos");
  fs.mkdirSync(reportDir, { recursive: true });
  fs.mkdirSync(screenshotsDir, { recursive: true });
  fs.mkdirSync(tracesDir, { recursive: true });
  fs.mkdirSync(videosDir, { recursive: true });

  const hasFeatures = hasFilesWithExt(paths.featuresDir, [".feature"]);
  const hasPlaywrightSpecs = hasFilesWithExt(paths.e2eSpecsDir, [".spec.ts", ".spec.js"]);

  if (!hasFeatures && !hasPlaywrightSpecs) {
    return {
      category: "e2e",
      total: 0,
      passed: 0,
      failed: 0,
      skipped: 0,
      durationMs: 0,
      status: "skipped",
      reportPath: reportDir,
    };
  }

  const headless = resolveHeadless(config.headless, cliHeadless);
  let server: ManagedServer | null = null;
  const startMs = Date.now();

  try {
    server = await ensureServerRunning(config);

    if (hasFeatures) {
      const cucumberJson = path.join(reportDir, "cucumber-report.json");
      const cucumberBin = path.join(TEST_ROOT, "node_modules", "@cucumber", "cucumber", "bin", "cucumber.js");

      const worldParams = JSON.stringify({
        baseUrl: config.baseUrl,
        headless,
        screenshotsDir,
        tracesDir,
        videosDir,
      });

      const importGlobs: string[] = [];
      if (fs.existsSync(paths.supportDir)) {
        importGlobs.push("--import", path.join(paths.supportDir, "**", "*.ts"));
      }
      if (fs.existsSync(paths.stepsDir)) {
        importGlobs.push("--import", path.join(paths.stepsDir, "**", "*.ts"));
      }

      const args = [
        "--import",
        "tsx",
        cucumberBin,
        path.join(paths.featuresDir, "**", "*.feature"),
        ...importGlobs,
        "--format",
        "progress-bar",
        "--format",
        `json:${cucumberJson}`,
        "--world-parameters",
        worldParams,
      ];

      console.log(`[e2e-runner] Launching Cucumber.js + Playwright Chromium (headless=${headless})...`);
      const proc = spawnSync(process.execPath, args, {
        cwd: TEST_ROOT,
        stdio: "inherit",
        env: {
          ...process.env,
          NODE_ENV: "test",
          TARGET_AUTH_REQUIRED: String(Boolean(config.authRequired)),
        },
      });

      const durationMs = Date.now() - startMs;
      const counts = parseCucumberJson(cucumberJson);
      const failed = proc.status !== 0 && counts.failed === 0 ? Math.max(1, counts.failed) : counts.failed;

      return {
        category: "e2e",
        total: counts.total,
        passed: counts.passed,
        failed,
        skipped: counts.skipped,
        durationMs,
        status: failed > 0 || proc.status !== 0 ? "failed" : "passed",
        reportPath: cucumberJson,
      };
    }

    // Fallback to Playwright Test when only e2e/specs/*.spec.ts exist
    const playwrightBin = path.join(TEST_ROOT, "node_modules", "@playwright", "test", "cli.js");
    const pwJson = path.join(reportDir, "playwright-results.json");
    const proc = spawnSync(
      process.execPath,
      [playwrightBin, "test", paths.e2eSpecsDir, ...(headless ? [] : ["--headed"])],
      {
        cwd: TEST_ROOT,
        stdio: "inherit",
        env: {
          ...process.env,
          PLAYWRIGHT_JSON_OUTPUT_NAME: pwJson,
          BASE_URL: config.baseUrl,
        },
      }
    );

    const durationMs = Date.now() - startMs;
    return {
      category: "e2e",
      total: 1,
      passed: proc.status === 0 ? 1 : 0,
      failed: proc.status === 0 ? 0 : 1,
      skipped: 0,
      durationMs,
      status: proc.status === 0 ? "passed" : "failed",
      reportPath: reportDir,
    };
  } catch (err) {
    const durationMs = Date.now() - startMs;
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[e2e-runner] Error: ${message}`);
    return {
      category: "e2e",
      total: 0,
      passed: 0,
      failed: 1,
      skipped: 0,
      durationMs,
      status: "failed",
      reportPath: reportDir,
      error: message,
    };
  } finally {
    if (server) {
      await server.stop();
    }
  }
}

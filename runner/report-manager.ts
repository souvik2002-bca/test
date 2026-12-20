import fs from "node:fs";
import path from "node:path";
import reporter from "multiple-cucumber-html-reporter";
import type { CategoryResult, ExecutionSummary, ProjectConfig, ProjectPaths } from "../shared/types.js";

interface VitestReportData {
  numTotalTests?: number;
  numPassedTests?: number;
  numFailedTests?: number;
  numPendingTests?: number;
  testResults?: Array<{
    name: string;
    status: string;
    assertionResults?: Array<{
      fullName: string;
      title: string;
      status: string;
      duration?: number;
      failureMessages?: string[];
    }>;
  }>;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function generateVitestHtmlReport(category: "unit" | "integration", jsonPath: string, outHtmlPath: string): void {
  if (!fs.existsSync(jsonPath)) return;
  const data = JSON.parse(fs.readFileSync(jsonPath, "utf-8")) as VitestReportData;
  const rows: string[] = [];

  for (const suite of data.testResults ?? []) {
    for (const t of suite.assertionResults ?? []) {
      const badgeClass = t.status === "passed" ? "pass" : t.status === "failed" ? "fail" : "skip";
      const errHtml =
        t.failureMessages && t.failureMessages.length > 0
          ? `<pre class="err">${escapeHtml(t.failureMessages.join("\n"))}</pre>`
          : "";
      rows.push(`
        <tr>
          <td>${escapeHtml(path.basename(suite.name))}</td>
          <td>${escapeHtml(t.fullName || t.title)}</td>
          <td><span class="badge ${badgeClass}">${escapeHtml(t.status.toUpperCase())}</span></td>
          <td>${Math.round(t.duration ?? 0)} ms</td>
          <td>${errHtml}</td>
        </tr>`);
    }
  }

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>${category.toUpperCase()} Test Report</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; margin: 24px; background: #0f172a; color: #e2e8f0; }
  h1 { margin-bottom: 8px; }
  .stats { display: flex; gap: 16px; margin-bottom: 20px; }
  .card { background: #1e293b; padding: 12px 18px; border-radius: 8px; }
  table { width: 100%; border-collapse: collapse; background: #1e293b; border-radius: 8px; overflow: hidden; }
  th, td { padding: 10px 12px; border-bottom: 1px solid #334155; text-align: left; vertical-align: top; }
  th { background: #334155; }
  .badge { padding: 2px 8px; border-radius: 4px; font-size: 12px; font-weight: 600; }
  .pass { background: #14532d; color: #86efac; }
  .fail { background: #7f1d1d; color: #fca5a5; }
  .skip { background: #78350f; color: #fde68a; }
  .err { margin: 0; white-space: pre-wrap; color: #fca5a5; font-size: 12px; }
</style>
</head>
<body>
  <h1>${category.toUpperCase()} Test Report</h1>
  <div class="stats">
    <div class="card">Total: <strong>${data.numTotalTests ?? 0}</strong></div>
    <div class="card">Passed: <strong>${data.numPassedTests ?? 0}</strong></div>
    <div class="card">Failed: <strong>${data.numFailedTests ?? 0}</strong></div>
    <div class="card">Skipped: <strong>${data.numPendingTests ?? 0}</strong></div>
  </div>
  <table>
    <thead><tr><th>Suite</th><th>Test</th><th>Status</th><th>Duration</th><th>Details</th></tr></thead>
    <tbody>${rows.join("")}</tbody>
  </table>
</body>
</html>`;

  fs.writeFileSync(outHtmlPath, html, "utf-8");
}

function generateCucumberHtmlReport(
  config: ProjectConfig,
  paths: ProjectPaths,
  headless: boolean
): string | null {
  const e2eReportDir = path.join(paths.reportsDir, "e2e");
  const cucumberJson = path.join(e2eReportDir, "cucumber-report.json");
  if (!fs.existsSync(cucumberJson)) return null;

  const htmlDir = path.join(paths.reportsDir, "cucumber");
  fs.mkdirSync(htmlDir, { recursive: true });

  reporter.generate({
    jsonDir: e2eReportDir,
    reportPath: htmlDir,
    reportName: `Cucumber BDD Report - ${config.name}`,
    pageTitle: `Cucumber Report - ${config.name}`,
    displayDuration: true,
    displayReportTime: true,
    metadata: {
      browser: { name: "chromium", version: headless ? "playwright (headless)" : "playwright (headed)" },
      device: "Local Machine",
      platform: { name: process.platform, version: process.version },
    },
    customData: {
      title: "Project Details",
      data: [
        { label: "Project", value: config.name },
        { label: "Project ID", value: config.projectId },
        { label: "Framework", value: config.framework },
        { label: "Target URL", value: config.baseUrl },
        { label: "Execution Date", value: new Date().toISOString() },
      ],
    },
  });

  return path.join(htmlDir, "index.html");
}

interface CucumberReportFeature {
  name?: string;
  elements?: Array<{
    name?: string;
    type?: string;
    steps?: Array<{
      name?: string;
      result?: { status?: string; error_message?: string };
    }>;
  }>;
}

function sanitizeScenarioPrefix(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 60);
}

function renderE2EScreenshotsSection(paths: ProjectPaths): string {
  const screenshotsDir = path.join(paths.reportsDir, "screenshots");
  const allFiles = fs.existsSync(screenshotsDir)
    ? fs.readdirSync(screenshotsDir).filter((f) => /\.(png|jpe?g|webp)$/i.test(f)).sort()
    : [];

  const cucumberJson = path.join(paths.reportsDir, "e2e", "cucumber-report.json");
  const scenarioCards: string[] = [];
  const usedFiles = new Set<string>();

  if (fs.existsSync(cucumberJson)) {
    const raw = fs.readFileSync(cucumberJson, "utf-8").trim();
    if (raw) {
      const features = JSON.parse(raw) as CucumberReportFeature[];
      for (const feat of features) {
        for (const el of feat.elements ?? []) {
          if (el.type === "background") continue;
          const scenarioName = el.name || "Unnamed Scenario";
          const prefix = sanitizeScenarioPrefix(scenarioName);
          const statuses = (el.steps ?? []).map((s) => s.result?.status ?? "skipped");
          const isFailed = statuses.some((s) => s === "failed" || s === "ambiguous" || s === "undefined");
          const statusLabel = isFailed ? "FAILED" : "PASSED";
          const statusClass = isFailed ? "failed" : "passed";

          const matched = allFiles.filter((f) => f.startsWith(`${prefix}__`) || f.startsWith(`${prefix}-`));
          for (const m of matched) usedFiles.add(m);

          const thumbs = matched
            .map((file) => {
              const relSrc = `screenshots/${encodeURIComponent(file)}`;
              const isShotFailed = file.includes("_FAILED");
              const shotClass = isShotFailed ? "shot-fail" : "shot-pass";
              return `
                <div class="shot-item ${shotClass}">
                  <a href="${relSrc}" target="_blank" title="Open full-size screenshot: ${escapeHtml(file)}">
                    <img src="${relSrc}" alt="${escapeHtml(scenarioName)} - ${escapeHtml(file)}" class="thumb" />
                  </a>
                  <div class="shot-caption">${escapeHtml(file)}</div>
                </div>`;
            })
            .join("");

          const errMsgs = (el.steps ?? [])
            .map((s) => s.result?.error_message)
            .filter(Boolean)
            .join("\n");

          scenarioCards.push(`
            <div class="scenario-card ${statusClass}-border">
              <div class="scenario-header">
                <strong>${escapeHtml(scenarioName)}</strong>
                <span class="badge ${isFailed ? "fail-badge" : "pass-badge"}">${statusLabel}</span>
              </div>
              ${errMsgs ? `<pre class="err">${escapeHtml(errMsgs)}</pre>` : ""}
              <div class="shot-grid">${thumbs || "<span class='muted'>No screenshots captured</span>"}</div>
            </div>`);
        }
      }
    }
  }

  const remaining = allFiles.filter((f) => !usedFiles.has(f));
  if (remaining.length > 0) {
    const extraThumbs = remaining
      .map((file) => {
        const relSrc = `screenshots/${encodeURIComponent(file)}`;
        const shotClass = file.includes("_FAILED") ? "shot-fail" : "shot-pass";
        return `
          <div class="shot-item ${shotClass}">
            <a href="${relSrc}" target="_blank" title="Open full-size screenshot">
              <img src="${relSrc}" alt="${escapeHtml(file)}" class="thumb" />
            </a>
            <div class="shot-caption">${escapeHtml(file)}</div>
          </div>`;
      })
      .join("");
    scenarioCards.push(`
      <div class="scenario-card">
        <div class="scenario-header"><strong>Additional Captured Screenshots</strong></div>
        <div class="shot-grid">${extraThumbs}</div>
      </div>`);
  }

  if (scenarioCards.length === 0) {
    return "";
  }

  return `
  <section class="screenshots-section">
    <h2>E2E Test Cases &amp; Screenshots</h2>
    ${scenarioCards.join("\n")}
  </section>`;
}

export function generateReports(
  config: ProjectConfig,
  paths: ProjectPaths,
  results: CategoryResult[],
  headless: boolean
): ExecutionSummary {
  fs.mkdirSync(paths.reportsDir, { recursive: true });

  // 1. Individual category HTML reports
  for (const r of results) {
    if (r.category === "unit" || r.category === "integration") {
      const jsonPath = path.join(paths.reportsDir, r.category, `${r.category}-results.json`);
      const htmlPath = path.join(paths.reportsDir, r.category, "index.html");
      generateVitestHtmlReport(r.category, jsonPath, htmlPath);
    } else if (r.category === "e2e") {
      generateCucumberHtmlReport(config, paths, headless);
    }
  }

  // 2. Overall summary
  const total = results.reduce((acc, r) => acc + r.total, 0);
  const passed = results.reduce((acc, r) => acc + r.passed, 0);
  const failed = results.reduce((acc, r) => acc + r.failed, 0);
  const skipped = results.reduce((acc, r) => acc + r.skipped, 0);
  const durationMs = results.reduce((acc, r) => acc + r.durationMs, 0);
  const status: "PASSED" | "FAILED" = failed > 0 ? "FAILED" : "PASSED";

  const summary: ExecutionSummary = {
    projectId: config.projectId,
    projectName: config.name,
    projectPath: config.projectPath,
    framework: config.framework,
    executedAt: new Date().toISOString(),
    browser: "chromium",
    headless,
    categories: results,
    overall: { total, passed, failed, skipped, durationMs, status },
  };

  fs.writeFileSync(path.join(paths.reportsDir, "summary.json"), JSON.stringify(summary, null, 2), "utf-8");

  // 3. Combined HTML report
  const categoryCards = results
    .map((r) => {
      const link =
        r.category === "e2e"
          ? "cucumber/index.html"
          : `${r.category}/index.html`;
      const hasReport = fs.existsSync(path.join(paths.reportsDir, link));
      return `
      <div class="card">
        <h3>${r.category.toUpperCase()} Tests</h3>
        <p>Status: <strong class="${r.status}">${r.status.toUpperCase()}</strong></p>
        <p>Total: ${r.total} | Passed: ${r.passed} | Failed: ${r.failed} | Skipped: ${r.skipped}</p>
        <p>Duration: ${(r.durationMs / 1000).toFixed(2)}s</p>
        ${r.error ? `<p class="err">${escapeHtml(r.error)}</p>` : ""}
        ${hasReport ? `<a href="${link}">Open ${r.category} report &rarr;</a>` : "<span>No report generated</span>"}
      </div>`;
    })
    .join("\n");

  const screenshotsSection = renderE2EScreenshotsSection(paths);

  const combinedHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>AI Frontend Test Report - ${escapeHtml(config.name)}</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; margin: 28px; background: #0f172a; color: #e2e8f0; }
  .header { background: #1e293b; padding: 20px; border-radius: 10px; margin-bottom: 20px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; }
  .card { background: #1e293b; padding: 18px; border-radius: 10px; border: 1px solid #334155; }
  .passed, .PASSED { color: #4ade80; }
  .failed, .FAILED { color: #f87171; }
  .skipped { color: #fbbf24; }
  .err { color: #fca5a5; font-size: 13px; white-space: pre-wrap; background: #0f172a; padding: 10px; border-radius: 6px; }
  a { color: #38bdf8; text-decoration: none; font-weight: 600; }
  .screenshots-section { margin-top: 28px; }
  .scenario-card { background: #1e293b; padding: 16px; border-radius: 10px; border: 1px solid #334155; margin-bottom: 16px; }
  .passed-border { border-left: 4px solid #4ade80; }
  .failed-border { border-left: 4px solid #f87171; }
  .scenario-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
  .badge { padding: 3px 10px; border-radius: 999px; font-size: 12px; font-weight: 700; }
  .pass-badge { background: #14532d; color: #86efac; }
  .fail-badge { background: #7f1d1d; color: #fca5a5; }
  .shot-grid { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 10px; }
  .shot-item { background: #0f172a; padding: 8px; border-radius: 8px; border: 2px solid #334155; max-width: 240px; }
  .shot-pass { border-color: #166534; }
  .shot-fail { border-color: #991b1b; }
  .thumb { width: 220px; height: 130px; object-fit: cover; border-radius: 4px; display: block; cursor: zoom-in; }
  .shot-caption { font-size: 11px; color: #94a3b8; margin-top: 6px; word-break: break-all; }
  .muted { color: #94a3b8; font-size: 13px; }
</style>
</head>
<body>
  <div class="header">
    <h1>AI FRONTEND TEST REPORT</h1>
    <p><strong>Project:</strong> ${escapeHtml(config.name)} (${escapeHtml(config.projectId)})</p>
    <p><strong>Path:</strong> ${escapeHtml(config.projectPath)}</p>
    <p><strong>Framework:</strong> ${escapeHtml(config.framework)} | <strong>Browser:</strong> chromium (headless=${headless})</p>
    <p><strong>Executed:</strong> ${escapeHtml(summary.executedAt)}</p>
    <h2>Overall: <span class="${status}">${status}</span> (${passed}/${total} passed, ${failed} failed, ${skipped} skipped in ${(durationMs / 1000).toFixed(2)}s)</h2>
  </div>
  <div class="grid">
    ${categoryCards}
  </div>
  ${screenshotsSection}
</body>
</html>`;

  fs.writeFileSync(path.join(paths.reportsDir, "index.html"), combinedHtml, "utf-8");
  return summary;
}

export function printConsoleSummary(summary: ExecutionSummary, reportsDir: string): void {
  console.log("\n========================================");
  console.log("AI FRONTEND TEST REPORT");
  console.log(`Project: ${summary.projectId}`);
  for (const cat of summary.categories) {
    const title = cat.category === "e2e" ? "E2E Tests" : `${cat.category[0].toUpperCase()}${cat.category.slice(1)} Tests`;
    console.log(`\n${title}:`);
    console.log(`Total: ${cat.total}`);
    console.log(`Passed: ${cat.passed}`);
    console.log(`Failed: ${cat.failed}`);
    if (cat.skipped > 0) console.log(`Skipped: ${cat.skipped}`);
  }
  console.log("\nOverall:");
  console.log(`Total: ${summary.overall.total}`);
  console.log(`Passed: ${summary.overall.passed}`);
  console.log(`Failed: ${summary.overall.failed}`);
  console.log(`\nStatus: ${summary.overall.status}`);
  console.log(`Report: ${path.join(reportsDir, "index.html")}`);
  console.log("========================================\n");
}

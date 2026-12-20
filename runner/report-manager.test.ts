import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { generateReports } from "./report-manager.js";
import type { CategoryResult, ProjectConfig, ProjectPaths } from "../shared/types.js";

describe("report-manager screenshot integration", () => {
  it("embeds passed and failed screenshot thumbnails alongside scenarios in reports/index.html", () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "report-shots-"));
    const reportsDir = path.join(tmpRoot, "reports");
    const e2eDir = path.join(reportsDir, "e2e");
    const screenshotsDir = path.join(reportsDir, "screenshots");
    fs.mkdirSync(e2eDir, { recursive: true });
    fs.mkdirSync(screenshotsDir, { recursive: true });

    // Create dummy PNG files
    fs.writeFileSync(path.join(screenshotsDir, "Login_success__FINAL_PASSED.png"), "png-pass");
    fs.writeFileSync(path.join(screenshotsDir, "Login_fail__FINAL_FAILED.png"), "png-fail");

    // Seed Cucumber JSON with one passed and one failed scenario
    fs.writeFileSync(
      path.join(e2eDir, "cucumber-report.json"),
      JSON.stringify([
        {
          id: "auth",
          keyword: "Feature",
          name: "Auth",
          uri: "features/auth.feature",
          line: 1,
          elements: [
            {
              id: "auth;login-success",
              keyword: "Scenario",
              name: "Login success",
              type: "scenario",
              line: 3,
              steps: [
                {
                  keyword: "Given ",
                  name: "user logs in",
                  line: 4,
                  result: { status: "passed", duration: 1000 },
                  embeddings: [{ data: Buffer.from("png-pass").toString("base64"), mime_type: "image/png" }],
                },
              ],
            },
            {
              id: "auth;login-fail",
              keyword: "Scenario",
              name: "Login fail",
              type: "scenario",
              line: 6,
              steps: [
                {
                  keyword: "Then ",
                  name: "error is shown",
                  line: 7,
                  result: { status: "failed", duration: 1000, error_message: "Expected alert" },
                  embeddings: [{ data: Buffer.from("png-fail").toString("base64"), mime_type: "image/png" }],
                },
              ],
            },
          ],
        },
      ])
    );

    const config: ProjectConfig = {
      projectId: "demo-app",
      name: "Demo App",
      projectPath: tmpRoot,
      framework: "react",
      language: "typescript",
      baseUrl: "http://localhost:5173",
    };
    const paths: ProjectPaths = {
      root: tmpRoot,
      projectJson: path.join(tmpRoot, "project.json"),
      generatedDir: path.join(tmpRoot, "generated"),
      unitDir: path.join(tmpRoot, "unit"),
      integrationDir: path.join(tmpRoot, "integration"),
      featuresDir: path.join(tmpRoot, "features"),
      stepsDir: path.join(tmpRoot, "steps"),
      e2eDir: path.join(tmpRoot, "e2e"),
      e2eSpecsDir: path.join(tmpRoot, "e2e", "specs"),
      supportDir: path.join(tmpRoot, "support"),
      configDir: path.join(tmpRoot, "config"),
      reportsDir,
    };
    const results: CategoryResult[] = [
      { category: "e2e", total: 2, passed: 1, failed: 1, skipped: 0, durationMs: 500, status: "failed" },
    ];

    generateReports(config, paths, results, false);

    const html = fs.readFileSync(path.join(reportsDir, "index.html"), "utf-8");
    expect(html).toContain('href="cucumber/index.html"');
    expect(html).toContain('src="screenshots/Login_success__FINAL_PASSED.png"');
    expect(html).toContain('href="screenshots/Login_success__FINAL_PASSED.png" target="_blank"');
    expect(html).toContain('src="screenshots/Login_fail__FINAL_FAILED.png"');
    expect(html).toContain("pass-badge");
    expect(html).toContain("fail-badge");
    expect(html).toContain("shot-pass");
    expect(html).toContain("shot-fail");

    // Verify multiple-cucumber-html-reporter generated reports/cucumber/ with embedded PNGs & error
    const cucumberIndex = path.join(reportsDir, "cucumber", "index.html");
    expect(fs.existsSync(cucumberIndex)).toBe(true);
    const featureHtmlDir = path.join(reportsDir, "cucumber", "features");
    const featureFiles = fs.readdirSync(featureHtmlDir).filter((f) => f.endsWith(".html"));
    expect(featureFiles.length).toBeGreaterThan(0);
    const featureHtml = fs.readFileSync(path.join(featureHtmlDir, featureFiles[0]), "utf-8");
    expect(featureHtml).toContain("data:image/png;base64");
    expect(featureHtml).toContain("Expected alert");
  });
});

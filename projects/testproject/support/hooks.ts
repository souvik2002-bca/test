import fs from "node:fs";
import path from "node:path";
import { After, AfterStep, Before, Status } from "@cucumber/cucumber";
import { chromium, type Locator, type Page } from "playwright";
import type { PlaywrightWorld } from "./world.js";

function getSensitiveLocators(page: Page): Locator[] {
  const selectors = [
    'input[type="password"]',
    'input[name*="password" i]',
    'input[name*="secret" i]',
    'input[name*="token" i]',
    'input[name*="key" i]',
  ];
  if (process.env.TARGET_AUTH_REQUIRED === "true") {
    selectors.push('input[name*="user" i]', 'input[type="email"]');
  }
  return [page.locator(selectors.join(", "))];
}

async function captureMaskedScreenshot(
  page: Page,
  dir: string,
  filename: string
): Promise<Buffer> {
  fs.mkdirSync(dir, { recursive: true });
  const filePath = path.join(dir, filename);
  return page.screenshot({
    path: filePath,
    fullPage: true,
    mask: getSensitiveLocators(page),
    maskColor: "#0f172a",
  });
}

function sanitizeName(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 60);
}

Before(async function (this: PlaywrightWorld) {
  this.browser = await chromium.launch({
    headless: this.parameters.headless ?? false,
    slowMo: this.parameters.headless ? 0 : 120,
  });
  this.context = await this.browser.newContext({ viewport: { width: 1280, height: 720 } });
  await this.context.tracing.start({ screenshots: true, snapshots: true });
  this.page = await this.context.newPage();
  (this as unknown as { _stepIndex?: number })._stepIndex = 0;
});

AfterStep(async function (this: PlaywrightWorld, step) {
  if (!this.page) return;
  const idx = ((this as unknown as { _stepIndex?: number })._stepIndex ?? 0) + 1;
  (this as unknown as { _stepIndex?: number })._stepIndex = idx;
  const stepText = step.pickleStep?.text ?? "";
  const isImportant = /sign in|login|submit|add|save|checkout|navigate|open|alert|error|welcome/i.test(stepText);
  if (!isImportant && step.result?.status !== Status.FAILED) return;

  const safeScenario = sanitizeName(step.pickle.name);
  const statusTag = step.result?.status === Status.FAILED ? "FAILED" : "STEP";
  const fileName = `${safeScenario}__step-${idx}_${statusTag}.png`;
  try {
    const buf = await captureMaskedScreenshot(this.page, this.parameters.screenshotsDir, fileName);
    await this.attach(buf, "image/png");
  } catch {
    // Ignore if page closed
  }
});

After(async function (this: PlaywrightWorld, scenario) {
  const safeName = sanitizeName(scenario.pickle.name);
  const isFailed = scenario.result?.status === Status.FAILED;
  const statusTag = isFailed ? "FAILED" : "PASSED";

  if (this.page) {
    try {
      const buf = await captureMaskedScreenshot(
        this.page,
        this.parameters.screenshotsDir,
        `${safeName}__FINAL_${statusTag}.png`
      );
      await this.attach(buf, "image/png");
    } catch {
      // Ignore if page closed
    }
  }

  if (this.context) {
    if (isFailed) {
      fs.mkdirSync(this.parameters.tracesDir, { recursive: true });
      await this.context.tracing.stop({
        path: path.join(this.parameters.tracesDir, `${safeName}-${Date.now()}.zip`),
      });
    } else {
      await this.context.tracing.stop();
    }
  }

  await this.context?.close();
  await this.browser?.close();
});

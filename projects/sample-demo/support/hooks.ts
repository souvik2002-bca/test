import fs from "node:fs";
import path from "node:path";
import { After, Before, Status } from "@cucumber/cucumber";
import { chromium } from "playwright";
import type { PlaywrightWorld } from "./world.js";

Before(async function (this: PlaywrightWorld) {
  this.browser = await chromium.launch({
    headless: this.parameters.headless ?? false,
    slowMo: this.parameters.headless ? 0 : 150,
  });
  this.context = await this.browser.newContext({
    viewport: { width: 1280, height: 720 },
  });
  this.page = await this.context.newPage();
});

After(async function (this: PlaywrightWorld, scenario) {
  if (scenario.result?.status === Status.FAILED && this.page) {
    const dir = this.parameters.screenshotsDir;
    fs.mkdirSync(dir, { recursive: true });
    const safeName = scenario.pickle.name.replace(/[^a-zA-Z0-9_-]/g, "_");
    const filePath = path.join(dir, `${safeName}-${Date.now()}.png`);
    await this.page.screenshot({ path: filePath, fullPage: true });
  }
  await this.context?.close();
  await this.browser?.close();
});

import { IWorldOptions, setWorldConstructor, World } from "@cucumber/cucumber";
import type { Browser, BrowserContext, Page } from "playwright";

export interface CustomWorldParams {
  baseUrl: string;
  headless: boolean;
  screenshotsDir: string;
  tracesDir: string;
  videosDir: string;
}

export class PlaywrightWorld extends World<CustomWorldParams> {
  browser?: Browser;
  context?: BrowserContext;
  page?: Page;

  constructor(options: IWorldOptions<CustomWorldParams>) {
    super(options);
  }
}

setWorldConstructor(PlaywrightWorld);

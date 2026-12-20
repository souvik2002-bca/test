import { Given, Then, When } from "@cucumber/cucumber";
import assert from "node:assert/strict";
import type { PlaywrightWorld } from "../support/world.js";

Given("the user opens the sample login page", async function (this: PlaywrightWorld) {
  if (!this.page) throw new Error("Page is not initialized");
  await this.page.goto(this.parameters.baseUrl);
  await this.page.getByRole("heading", { name: "Sign In" }).waitFor();
});

When("the user enters {string} into the email field", async function (this: PlaywrightWorld, email: string) {
  if (!this.page) throw new Error("Page is not initialized");
  await this.page.getByLabel("Email").fill(email);
});

When(/^(?:the user )?clicks the login button$/, async function (this: PlaywrightWorld) {
  if (!this.page) throw new Error("Page is not initialized");
  await this.page.getByRole("button", { name: "Login" }).click();
});

Then("the status message should show {string}", async function (this: PlaywrightWorld, expected: string) {
  if (!this.page) throw new Error("Page is not initialized");
  const text = await this.page.locator("#status").textContent();
  assert.equal(text?.trim(), expected);
});

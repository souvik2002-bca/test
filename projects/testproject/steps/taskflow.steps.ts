import { Given, Then, When } from "@cucumber/cucumber";
import assert from "node:assert/strict";
import type { PlaywrightWorld } from "../support/world.js";

Given("the user opens the TaskFlow portal", async function (this: PlaywrightWorld) {
  if (!this.page) throw new Error("Page not initialized");
  await this.page.goto(this.parameters.baseUrl);
  await this.page.getByRole("heading", { name: "Sign In to TaskFlow" }).waitFor();
});

When(
  "the user signs in with {string} and {string}",
  async function (this: PlaywrightWorld, email: string, password: string) {
    if (!this.page) throw new Error("Page not initialized");
    await this.page.getByLabel("Email").fill(email);
    await this.page.getByLabel("Password").fill(password);
    await this.page.getByRole("button", { name: "Sign In" }).click();
  }
);

Then("the dashboard should welcome {string}", async function (this: PlaywrightWorld, email: string) {
  if (!this.page) throw new Error("Page not initialized");
  await this.page.getByRole("heading", { name: `Welcome, ${email}` }).waitFor();
});

When("the user adds a task {string}", async function (this: PlaywrightWorld, task: string) {
  if (!this.page) throw new Error("Page not initialized");
  await this.page.getByLabel("New Task").fill(task);
  await this.page.getByRole("button", { name: "Add Task" }).click();
});

Then("{string} should appear in the task list", async function (this: PlaywrightWorld, task: string) {
  if (!this.page) throw new Error("Page not initialized");
  const item = this.page.getByText(task);
  await item.waitFor();
  assert.equal(await item.isVisible(), true);
});

Then("an alert {string} should be visible", async function (this: PlaywrightWorld, msg: string) {
  if (!this.page) throw new Error("Page not initialized");
  const alert = this.page.getByRole("alert");
  await alert.waitFor();
  const text = await alert.textContent();
  assert.equal(text?.trim(), msg);
});

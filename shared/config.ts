import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import type { ProjectPaths } from "./types.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const TEST_ROOT = path.resolve(__dirname, "..");
export const PROJECTS_ROOT = path.join(TEST_ROOT, "projects");

// Load optional .env in test/ or tool/ without requiring Python
dotenv.config({ path: path.join(TEST_ROOT, ".env") });

export function getProjectPaths(projectId: string): ProjectPaths {
  const safeId = projectId.replace(/[^a-zA-Z0-9._-]/g, "");
  if (!safeId || safeId !== projectId) {
    throw new Error(`Invalid project ID "${projectId}". Use only alphanumeric, '.', '_', or '-' characters.`);
  }
  const root = path.join(PROJECTS_ROOT, safeId);
  return {
    root,
    projectJson: path.join(root, "project.json"),
    generatedDir: path.join(root, "generated"),
    unitDir: path.join(root, "unit"),
    integrationDir: path.join(root, "integration"),
    featuresDir: path.join(root, "features"),
    stepsDir: path.join(root, "steps"),
    e2eDir: path.join(root, "e2e"),
    e2eSpecsDir: path.join(root, "e2e", "specs"),
    supportDir: path.join(root, "support"),
    configDir: path.join(root, "config"),
    reportsDir: path.join(root, "reports"),
  };
}

export function resolveHeadless(configHeadless?: boolean, cliHeadless?: boolean): boolean {
  if (typeof cliHeadless === "boolean") return cliHeadless;
  if (process.env.BROWSER_HEADLESS !== undefined) {
    return process.env.BROWSER_HEADLESS.toLowerCase() === "true";
  }
  if (typeof configHeadless === "boolean") return configHeadless;
  return false; // Visible Chromium by default
}

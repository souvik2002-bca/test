import fs from "node:fs";
import type { ProjectConfig, ProjectPaths } from "../shared/types.js";
import { getProjectPaths } from "../shared/config.js";

export interface LoadedProject {
  config: ProjectConfig;
  paths: ProjectPaths;
}

export function loadProject(projectId: string): LoadedProject {
  const paths = getProjectPaths(projectId);

  if (!fs.existsSync(paths.root)) {
    throw new Error(
      `Project "${projectId}" not found at "${paths.root}". Run Python test generation first or check available projects.`
    );
  }

  if (!fs.existsSync(paths.projectJson)) {
    throw new Error(
      `Missing project.json for "${projectId}" at "${paths.projectJson}".`
    );
  }

  const raw = fs.readFileSync(paths.projectJson, "utf-8");
  const config = JSON.parse(raw) as ProjectConfig;

  if (!config.projectId || !config.name || !config.baseUrl) {
    throw new Error(
      `Invalid project.json for "${projectId}": "projectId", "name", and "baseUrl" are required.`
    );
  }

  fs.mkdirSync(paths.reportsDir, { recursive: true });
  return { config, paths };
}

export function hasFilesWithExt(dirPath: string, extensions: string[]): boolean {
  if (!fs.existsSync(dirPath)) return false;
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (hasFilesWithExt(`${dirPath}/${entry.name}`, extensions)) return true;
    } else if (extensions.some((ext) => entry.name.endsWith(ext))) {
      return true;
    }
  }
  return false;
}

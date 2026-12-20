import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import waitOn from "wait-on";
import type { ProjectConfig } from "../shared/types.js";

export interface ManagedServer {
  url: string;
  startedByRunner: boolean;
  stop: () => Promise<void>;
}

async function isUrlReachable(url: string): Promise<boolean> {
  if (!url.startsWith("http://") && !url.startsWith("https://")) {
    return true;
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    const res = await fetch(url, { method: "GET", signal: controller.signal });
    clearTimeout(timer);
    return res.status < 500;
  } catch {
    return false;
  }
}

function stopChildProcess(child: ChildProcess, label: string): void {
  if (child.killed || child.exitCode !== null) return;
  console.log(`[server-manager] Stopping runner-started ${label}...`);
  if (process.platform === "win32" && child.pid) {
    spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"], { stdio: "ignore" });
  } else {
    child.kill("SIGTERM");
  }
}

async function startSingleService(
  label: string,
  url: string,
  command: string | undefined,
  cwd: string,
  readyTimeoutMs: number
): Promise<ChildProcess | null> {
  if (await isUrlReachable(url)) {
    console.log(`[server-manager] ${label} already reachable at ${url} (externally managed).`);
    return null;
  }
  if (!command) {
    throw new Error(
      `${label} is not reachable at ${url} and no start command is configured in project.json.`
    );
  }

  console.log(`[server-manager] Starting ${label}: "${command}" in "${cwd}"...`);
  const child = spawn(command, {
    cwd,
    shell: true,
    stdio: "pipe",
    windowsHide: true,
  });

  child.stderr?.on("data", (chunk: Buffer) => {
    const text = chunk.toString().trim();
    if (text) console.error(`[${label}] ${text}`);
  });

  const waitTarget = url.replace(/^https?:\/\//, (m) => (m === "https://" ? "https-get://" : "http-get://"));
  await waitOn({
    resources: [waitTarget],
    timeout: readyTimeoutMs,
    interval: 500,
    validateStatus: (status: number) => status >= 200 && status < 500,
  });

  console.log(`[server-manager] ${label} ready at ${url}.`);
  return child;
}

export async function ensureServerRunning(config: ProjectConfig): Promise<ManagedServer> {
  const {
    baseUrl,
    installCommand,
    autoInstall,
    startCommand,
    projectPath,
    backendPath,
    backendUrl,
    backendStartCommand,
    readyTimeoutMs = 45_000,
  } = config;

  if (autoInstall && installCommand && !fs.existsSync(path.join(projectPath, "node_modules"))) {
    console.log(`[server-manager] Installing target dependencies via "${installCommand}"...`);
    const installRes = spawnSync(installCommand, { cwd: projectPath, shell: true, stdio: "inherit" });
    if (installRes.status !== 0) {
      throw new Error(`Target dependency install failed with exit code ${installRes.status}`);
    }
  }

  const startedChildren: Array<{ child: ChildProcess; label: string }> = [];

  try {
    if (backendUrl && backendStartCommand) {
      const beChild = await startSingleService(
        "backend-server",
        backendUrl,
        backendStartCommand,
        backendPath || projectPath,
        readyTimeoutMs
      );
      if (beChild) startedChildren.push({ child: beChild, label: "backend-server" });
    }

    const feChild = await startSingleService(
      "target-server",
      baseUrl,
      startCommand,
      projectPath,
      readyTimeoutMs
    );
    if (feChild) startedChildren.push({ child: feChild, label: "target-server" });
  } catch (err) {
    for (const item of startedChildren.reverse()) {
      stopChildProcess(item.child, item.label);
    }
    throw err;
  }

  return {
    url: baseUrl,
    startedByRunner: startedChildren.length > 0,
    stop: async () => {
      for (const item of startedChildren.reverse()) {
        stopChildProcess(item.child, item.label);
      }
    },
  };
}

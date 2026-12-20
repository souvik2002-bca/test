export type TestCategory = "unit" | "integration" | "e2e";

export interface ProjectConfig {
  projectId: string;
  name: string;
  projectPath: string;
  framework: string;
  language: string;
  packageManager?: string;
  baseUrl: string;
  installCommand?: string;
  autoInstall?: boolean;
  startCommand?: string;
  backendPath?: string;
  backendUrl?: string;
  backendStartCommand?: string;
  readyTimeoutMs?: number;
  headless?: boolean;
  authRequired?: boolean;
  aliases?: Record<string, string>;
}

export interface CategoryResult {
  category: TestCategory;
  total: number;
  passed: number;
  failed: number;
  skipped: number;
  durationMs: number;
  status: "passed" | "failed" | "skipped";
  reportPath?: string;
  error?: string;
}

export interface ExecutionSummary {
  projectId: string;
  projectName: string;
  projectPath: string;
  framework: string;
  executedAt: string;
  browser: string;
  headless: boolean;
  categories: CategoryResult[];
  overall: {
    total: number;
    passed: number;
    failed: number;
    skipped: number;
    durationMs: number;
    status: "PASSED" | "FAILED";
  };
}

export interface ProjectPaths {
  root: string;
  projectJson: string;
  generatedDir: string;
  unitDir: string;
  integrationDir: string;
  featuresDir: string;
  stepsDir: string;
  e2eDir: string;
  e2eSpecsDir: string;
  supportDir: string;
  configDir: string;
  reportsDir: string;
}

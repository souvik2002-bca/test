declare module "multiple-cucumber-html-reporter" {
  export function generate(options: Record<string, unknown>): void;
}

declare module "wait-on" {
  export default function waitOn(options: {
    resources: string[];
    timeout?: number;
    interval?: number;
    validateStatus?: (status: number) => boolean;
  }): Promise<void>;
}

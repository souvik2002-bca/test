import { describe, expect, it } from "vitest";

function formatCurrency(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

describe("formatCurrency", () => {
  it("formats positive integers with two decimals", () => {
    expect(formatCurrency(25)).toBe("$25.00");
  });

  it("formats zero correctly", () => {
    expect(formatCurrency(0)).toBe("$0.00");
  });
});

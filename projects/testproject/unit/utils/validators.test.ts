import { describe, expect, it } from "vitest";
import { validateEmail, validatePassword } from "@/utils/validators";

describe("validators", () => {
  it("accepts valid email and rejects invalid email", () => {
    expect(validateEmail("user@example.com")).toBeNull();
    expect(validateEmail("")).toBe("Email is required");
    expect(validateEmail("bad-email")).toBe("Enter a valid email address");
  });

  it("enforces password length", () => {
    expect(validatePassword("secret123")).toBeNull();
    expect(validatePassword("")).toBe("Password is required");
    expect(validatePassword("123")).toBe("Password must be at least 6 characters");
  });
});

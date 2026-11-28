import { describe, expect, it } from "vitest";

import {
  normalizeEmail,
  normalizeOtpCode,
  validateEmail,
  validateOtpCode,
} from "@/lib/auth-validation";

describe("auth validation", () => {
  it("normalizes email by trimming and lowercasing", () => {
    expect(normalizeEmail("  Founder@BrandMirror.com ")).toBe("founder@brandmirror.com");
  });

  it("rejects empty and malformed emails", () => {
    expect(validateEmail("")).toBe("Enter your email address.");
    expect(validateEmail("   ")).toBe("Enter your email address.");
    expect(validateEmail("not-an-email")).toBe("Enter a valid email address.");
    expect(validateEmail("founder@example.com")).toBeNull();
  });

  it("accepts only 6 numeric digits for one-time codes", () => {
    expect(normalizeOtpCode("12 34-5678")).toBe("123456");
    expect(validateOtpCode("")).toBe("Enter the 6-digit code from your email.");
    expect(validateOtpCode("12345")).toBe("Enter the 6-digit code from your email.");
    expect(validateOtpCode("123456")).toBeNull();
  });
});
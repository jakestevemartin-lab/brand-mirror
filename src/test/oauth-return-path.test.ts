import { describe, expect, it } from "vitest";
import { oauthReturnPath } from "@/lib/oauth-return-path";

describe("OAuth local return paths", () => {
  it("preserves the consent authorization and fragment", () => {
    expect(oauthReturnPath("/.lovable/oauth/consent?authorization_id=abc#decision")).toBe("/.lovable/oauth/consent?authorization_id=abc#decision");
  });
  it("rejects external and malformed return targets", () => {
    for (const path of ["//evil.invalid", "/\\evil.invalid", "https://evil.invalid", "/\nnext", null]) expect(oauthReturnPath(path)).toBe("/");
  });
});
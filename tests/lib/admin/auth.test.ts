import { describe, expect, it } from "vitest";
import { isAdminTokenValid } from "@/lib/admin/auth";

describe("admin token auth", () => {
  it("accepts the configured token", () => {
    expect(isAdminTokenValid("secret", "secret")).toBe(true);
  });

  it("rejects missing or incorrect tokens", () => {
    expect(isAdminTokenValid(undefined, "secret")).toBe(false);
    expect(isAdminTokenValid("wrong", "secret")).toBe(false);
    expect(isAdminTokenValid("secret", undefined)).toBe(false);
  });
});

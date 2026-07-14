import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";

describe("password hashing", () => {
  it("hashes and verifies passwords without storing plain text", async () => {
    const hash = await hashPassword("DevPassword123!");

    expect(hash).toMatch(/^scrypt\$/);
    expect(hash).not.toContain("DevPassword123!");
    expect(await verifyPassword("DevPassword123!", hash)).toBe(true);
    expect(await verifyPassword("WrongPassword123!", hash)).toBe(false);
  });
});

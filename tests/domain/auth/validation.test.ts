import { describe, expect, it } from "vitest";
import { loginSchema, registerSchema } from "@/domain/auth/validation";

describe("auth validation", () => {
  it("validates registration input and normalizes email", () => {
    const result = registerSchema.parse({
      name: "Pessoa Teste",
      email: "USER@Example.COM",
      password: "DevPassword123!"
    });

    expect(result.email).toBe("user@example.com");
  });

  it("rejects weak passwords", () => {
    expect(() =>
      registerSchema.parse({
        name: "Pessoa Teste",
        email: "user@example.com",
        password: "password"
      })
    ).toThrow();
  });

  it("validates login input", () => {
    expect(
      loginSchema.parse({
        email: "USER@Example.COM",
        password: "anything"
      }).email
    ).toBe("user@example.com");
  });
});

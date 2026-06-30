import { describe, expect, it } from "vitest";
import {
  createAdminOverrideSchema,
  updateAdminBeachSchema
} from "@/domain/admin/validation";

describe("admin validation", () => {
  it("validates manual override input", () => {
    const result = createAdminOverrideSchema.safeParse({
      color: "red",
      reason: "Indicação oficial no local"
    });

    expect(result.success).toBe(true);
  });

  it("rejects override without a valid reason", () => {
    const result = createAdminOverrideSchema.safeParse({
      color: "red",
      reason: "x"
    });

    expect(result.success).toBe(false);
  });

  it("validates beach edit status and lifeguard fields", () => {
    const result = updateAdminBeachSchema.safeParse({
      hasLifeguard: true,
      status: "inactive"
    });

    expect(result.success).toBe(true);
  });
});

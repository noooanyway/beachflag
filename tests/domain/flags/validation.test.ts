import { describe, expect, it } from "vitest";
import { createFlagReportSchema } from "@/domain/flags/validation";

describe("flag report validation", () => {
  it("accepts a valid flag report input", () => {
    const result = createFlagReportSchema.safeParse({
      color: "green",
      sourceType: "normal_user",
      anonymousUserKey: "anon-1",
      location: {
        latitude: 38.6796,
        longitude: -9.3376,
        distanceMeters: 120
      },
      confidence: 0.8,
      evidence: "photo",
      photoUrl: "https://example.com/photo.jpg"
    });

    expect(result.success).toBe(true);
  });

  it("rejects invalid color, confidence and coordinates", () => {
    const result = createFlagReportSchema.safeParse({
      color: "purple",
      sourceType: "normal_user",
      confidence: 2,
      location: {
        latitude: 120,
        longitude: -200
      }
    });

    expect(result.success).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { calculateFlagState } from "@/domain/flags";
import { formatStateBreakdownReason } from "@/lib/admin/breakdown";

describe("admin state breakdown", () => {
  it("explains manual override state", () => {
    expect(
      formatStateBreakdownReason({
        status: "manually_overridden",
        scoresByColor: []
      })
    ).toBe("Override manual ativo.");
  });

  it("explains conflict between two colors", () => {
    expect(
      formatStateBreakdownReason({
        status: "conflict",
        scoresByColor: [
          { color: "yellow", score: 1.5, reportCount: 1 },
          { color: "red", score: 1.4, reportCount: 1 }
        ]
      })
    ).toBe("Conflito entre Amarela e Vermelha.");
  });

  it("maps override through the scoring engine to manually_overridden", () => {
    const state = calculateFlagState([], {
      now: new Date("2026-06-30T12:00:00.000Z"),
      manualOverride: {
        color: "red",
        reason: "Decisão oficial"
      }
    });

    expect(state.status).toBe("manually_overridden");
    expect(state.color).toBe("red");
  });
});

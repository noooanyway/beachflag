import { describe, expect, it } from "vitest";
import {
  applyReputationDelta,
  applyReputationMultiplierToConfidence,
  clampReputation,
  getReputationMultiplier,
  getReputationPoints
} from "@/domain/reputation/reputation";

describe("reputation", () => {
  it("maps fixed events to reputation points", () => {
    expect(getReputationPoints("report_confirmed")).toBe(2);
    expect(getReputationPoints("report_helped_change")).toBe(4);
    expect(getReputationPoints("report_disagreed_with_consensus")).toBe(-1);
    expect(getReputationPoints("report_rejected")).toBe(-5);
    expect(getReputationPoints("photo_validated")).toBe(2);
    expect(getReputationPoints("photo_rejected")).toBe(-2);
    expect(getReputationPoints("abuse_penalty")).toBe(-10);
  });

  it("clamps manual adjustments and final reputation", () => {
    expect(getReputationPoints("moderator_adjustment", 80)).toBe(50);
    expect(getReputationPoints("moderator_adjustment", -80)).toBe(-50);
    expect(applyReputationDelta(990, 50)).toBe(1000);
    expect(applyReputationDelta(-90, -50)).toBe(-100);
    expect(clampReputation(Number.NaN)).toBe(0);
  });

  it("does not apply reputation multiplier to anonymous reports", () => {
    expect(
      getReputationMultiplier({
        reputationScore: 500,
        sourceType: "normal_user",
        isAuthenticated: false
      })
    ).toBe(1);
  });

  it("does not apply reputation multiplier to official source types", () => {
    for (const sourceType of [
      "admin",
      "lifeguard",
      "concessionaire",
      "municipality"
    ] as const) {
      expect(
        getReputationMultiplier({
          reputationScore: 500,
          sourceType,
          isAuthenticated: true
        })
      ).toBe(1);
    }
  });

  it("applies multiplier bands for authenticated community reports", () => {
    expect(
      getReputationMultiplier({
        reputationScore: -1,
        sourceType: "normal_user",
        isAuthenticated: true
      })
    ).toBe(0.6);
    expect(
      getReputationMultiplier({
        reputationScore: 19,
        sourceType: "normal_user",
        isAuthenticated: true
      })
    ).toBe(1);
    expect(
      getReputationMultiplier({
        reputationScore: 20,
        sourceType: "normal_user",
        isAuthenticated: true
      })
    ).toBe(1.1);
    expect(
      getReputationMultiplier({
        reputationScore: 100,
        sourceType: "trusted_user",
        isAuthenticated: true
      })
    ).toBe(1.2);
  });

  it("keeps confidence between zero and one after reputation multiplier", () => {
    expect(applyReputationMultiplierToConfidence(0.8, 1.2)).toBeCloseTo(0.96);
    expect(applyReputationMultiplierToConfidence(0.9, 1.2)).toBe(1);
    expect(applyReputationMultiplierToConfidence(-1, 1.2)).toBe(0);
  });
});

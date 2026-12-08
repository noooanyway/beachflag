import { describe, expect, it } from "vitest";
import {
  aggregateScoresByColor,
  calculateFlagState,
  calculateReportScore,
  getConfidenceLabel,
  type FlagReportInput
} from "@/domain/flags";

const now = new Date("2026-12-08T12:00:00Z");
const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000);
function report(sourceId: string | undefined, changes: Partial<FlagReportInput> = {}): FlagReportInput {
  return {
    id: sourceId, sourceId, color: "green", sourceType: "normal_user",
    reportedAt: ago(5), distanceMeters: 100, ...changes
  };
}

describe("confirmation and source independence", () => {
  it.each(["normal_user", "trusted_user"] as const)("does not confirm a lone %s even with reviewed evidence", (sourceType) => {
    const state = calculateFlagState([report("a", { sourceType, evidence: "photo_validated" })], { now });
    expect(state.status).toBe("low_confidence");
    expect(state.confidenceScore).toBeLessThan(0.5);
    expect(getConfidenceLabel(state.confidenceScore, state.status)).toBe("Baixa");
  });

  it("repeated reports cannot accumulate weight or confidence", () => {
    const latest = report("a", { id: "latest" });
    const repeats = Array.from({ length: 8 }, (_, i) =>
      report("a", { id: `old-${i}`, reportedAt: ago(6 + i * 10) })
    );
    expect(calculateFlagState([...repeats, latest], { now })).toEqual(calculateFlagState([latest], { now }));
  });

  it("uses only the latest colour from a source regardless of input order", () => {
    const observations = [report("a"), report("a", { id: "new", color: "red", reportedAt: ago(1) })];
    for (const reports of [observations, [...observations].reverse()]) {
      expect(aggregateScoresByColor(reports, now)).toMatchObject([{ color: "red", score: 0.7 }]);
      expect(aggregateScoresByColor(reports, now)).toHaveLength(1);
    }
  });

  it.each(["unknown", "red"] as const)("does not revive an older observation when the latest is unusable (%s)", (color) => {
    const state = calculateFlagState([
      report("a", { sourceType: "lifeguard" }),
      report("a", { id: "new", color, reportedAt: ago(1), reportConfidence: 0 })
    ], { now });
    expect(state.status).toBe("no_data");
  });

  it("does not treat report ids as independent source ids", () => {
    const state = calculateFlagState([
      report(undefined, { id: "a", sourceType: "lifeguard" }),
      report(undefined, { id: "b", sourceType: "lifeguard" })
    ], { now });
    expect(state.status).toBe("low_confidence");
    expect(state.aggregatedScores[0].reports).toHaveLength(1);
    expect(state.aggregatedScores[0].independentRecentSourceCount).toBe(0);
  });

  it("confirms two recent eligible accounts, but not anonymous accounts or cameras alone", () => {
    const pair = [report("a"), report("b")];
    expect(calculateFlagState(pair, { now }).status).toBe("confirmed");
    expect(calculateFlagState(pair.map((r) => ({ ...r, confirmationEligible: false })), { now }).status).toBe("low_confidence");
    expect(calculateFlagState(pair.map((r) => ({ ...r, sourceType: "camera_ml_high" })), { now }).status).toBe("low_confidence");
  });

  it("expires the confirmation quorum after 30 minutes and the observation after 120", () => {
    const pair = [report("a", { reportedAt: now }), report("b", { reportedAt: now })];
    const calculate = (minutes: number) => calculateFlagState(pair, {
      now: new Date(now.getTime() + minutes * 60_000)
    });
    expect(calculate(30).status).toBe("confirmed");
    expect(calculate(30.001).status).toBe("low_confidence");
    expect(calculate(120).status).toBe("low_confidence");
    expect(calculate(120.001).status).toBe("stale");
  });

  it("does not add stale observations to fresh evidence for the same colour", () => {
    const fresh = report("a");
    const stale = report("old", { sourceType: "admin", reportedAt: ago(121) });
    expect(calculateFlagState([fresh, stale], { now })).toEqual(calculateFlagState([fresh], { now }));
  });

  it("a weak colour cannot replace confirmed evidence just by exceeding its score", () => {
    const reports = [report("a", { color: "red", sourceType: "trusted_user", evidence: "photo_validated" })];
    const first = calculateFlagState(reports, { now, previousState: { color: "green", status: "confirmed", score: 0.1 } });
    const second = calculateFlagState(reports, { now, previousState: first });
    expect(first).toMatchObject({ color: "green", status: "candidate", confidenceScore: 0 });
    expect(second).toEqual(first);
  });

  it("ignores future dates and clamps invalid confidence before scoring", () => {
    for (const reportConfidence of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(calculateFlagState([report("a", { sourceType: "lifeguard", reportConfidence })], { now }).status).toBe("no_data");
    }
    expect(calculateFlagState([report("a", { reportedAt: ago(-1), sourceType: "lifeguard" })], { now }).status).toBe("no_data");
    expect(calculateReportScore(report("a", { reportConfidence: 20 }), now).score).toBe(0.7);
  });
});

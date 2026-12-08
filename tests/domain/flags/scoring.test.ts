import { describe, expect, it } from "vitest";
import {
  aggregateScoresByColor,
  calculateFlagState,
  calculateReportScore,
  detectConflict,
  type FlagReportInput
} from "@/domain/flags";

describe("flag scoring", () => {
  const now = new Date("2026-06-30T12:00:00.000Z");

  it("applies the weighted score formula", () => {
    const scored = calculateReportScore(
      {
        color: "green",
        sourceType: "trusted_user",
        reportedAt: minutesAgo(20),
        distanceMeters: 1_000,
        evidence: "photo",
        reportConfidence: 0.8
      },
      now
    );

    expect(scored.score).toBeCloseTo(1.5 * 0.7 * 0.6 * 1.4 * 0.8);
  });

  it("uses reportConfidence 1.0 when it is omitted", () => {
    const scored = calculateReportScore(
      {
        color: "green",
        sourceType: "normal_user",
        reportedAt: minutesAgo(5),
        distanceMeters: 100
      },
      now
    );

    expect(scored.reportConfidence).toBe(1);
    expect(scored.score).toBeCloseTo(0.7);
  });

  it("aggregates weighted scores by color", () => {
    const aggregated = aggregateScoresByColor(
      [
        report({ color: "green", sourceType: "normal_user" }),
        report({ color: "green", sourceType: "trusted_user" }),
        report({ color: "red", sourceType: "normal_user" })
      ],
      now
    );

    expect(aggregated[0]).toMatchObject({
      color: "green",
      score: 2.2
    });
    expect(aggregated[1]).toMatchObject({
      color: "red",
      score: 0.7
    });
  });

  it("does not let simple majority beat a more trusted source", () => {
    const state = calculateFlagState(
      [
        report({ id: "u1", color: "green", sourceType: "normal_user" }),
        report({ id: "u2", color: "green", sourceType: "normal_user" }),
        report({ id: "u3", color: "green", sourceType: "normal_user" }),
        report({ id: "l1", color: "red", sourceType: "lifeguard" })
      ],
      { now }
    );

    expect(state.color).toBe("red");
    expect(state.score).toBeCloseTo(3);
  });

  it("detects conflict when the top scores are close", () => {
    const aggregated = aggregateScoresByColor(
      [
        report({ color: "green", sourceType: "trusted_user" }),
        report({ color: "yellow", sourceType: "camera_manual" })
      ],
      now
    );

    expect(detectConflict(aggregated)).toBe(true);
  });

  it("keeps camera ML observations weighted, not absolute", () => {
    const state = calculateFlagState(
      [
        report({ id: "ml1", color: "red", sourceType: "camera_ml_high" }),
        report({ id: "l1", color: "green", sourceType: "lifeguard" })
      ],
      { now }
    );

    expect(state.color).toBe("green");
    expect(state.aggregatedScores[0].score).toBeCloseTo(3);
    expect(state.aggregatedScores[1].score).toBeCloseTo(1.2);
  });

  function report(
    overrides: Partial<FlagReportInput> = {}
  ): FlagReportInput {
    return {
      id: overrides.id ?? `${overrides.color}-${overrides.sourceType}`,
      sourceId: overrides.sourceId ?? overrides.id ?? `${overrides.color}-${overrides.sourceType}`,
      color: "green",
      sourceType: "normal_user",
      reportedAt: minutesAgo(5),
      distanceMeters: 100,
      evidence: "none",
      ...overrides
    };
  }

  function minutesAgo(minutes: number): Date {
    return new Date(now.getTime() - minutes * 60_000);
  }
});

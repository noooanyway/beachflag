import { describe, expect, it } from "vitest";
import {
  calculateFlagState,
  getConfidenceLabel,
  getFlagColorLabel,
  getFlagStateStatusLabel,
  type FlagReportInput
} from "@/domain/flags";

describe("flag state", () => {
  const now = new Date("2026-06-30T12:00:00.000Z");

  it("returns no_data when there are no reports", () => {
    const state = calculateFlagState([], { now });

    expect(state.status).toBe("no_data");
    expect(state.color).toBe("unknown");
    expect(state.confidenceScore).toBe(0);
  });

  it("returns stale when all reports are older than 120 minutes", () => {
    const state = calculateFlagState(
      [
        report({
          color: "green",
          sourceType: "lifeguard",
          reportedAt: minutesAgo(121)
        })
      ],
      { now }
    );

    expect(state.status).toBe("stale");
    expect(state.color).toBe("green");
  });

  it("returns low_confidence for one isolated weak report", () => {
    const state = calculateFlagState(
      [
        report({
          color: "yellow",
          sourceType: "normal_user_new",
          distanceMeters: undefined
        })
      ],
      { now }
    );

    expect(state.status).toBe("low_confidence");
    expect(state.color).toBe("yellow");
  });

  it("returns confirmed with strong consistent reports", () => {
    const state = calculateFlagState(
      [
        report({
          id: "lifeguard-1",
          sourceId: "lifeguard-1",
          color: "red",
          sourceType: "lifeguard"
        }),
        report({
          id: "lifeguard-2",
          sourceId: "lifeguard-2",
          color: "red",
          sourceType: "lifeguard"
        })
      ],
      { now }
    );

    expect(state.status).toBe("confirmed");
    expect(state.color).toBe("red");
    expect(state.confidenceScore).toBeGreaterThanOrEqual(0.75);
  });

  it("hysteresis blocks a change from one weak report", () => {
    const state = calculateFlagState(
      [
        report({
          id: "user-1",
          sourceId: "user-1",
          color: "yellow",
          sourceType: "normal_user"
        })
      ],
      {
        now,
        previousState: {
          color: "green",
          status: "confirmed",
          score: 2
        }
      }
    );

    expect(state.status).toBe("candidate");
    expect(state.color).toBe("green");
    expect(state.winningScore?.color).toBe("yellow");
    const repeated = calculateFlagState(
      [report({ color: "yellow", sourceId: "user-1", sourceType: "normal_user" })],
      { now, previousState: state }
    );
    expect(repeated).toMatchObject({ color: "green", status: "candidate" });
  });

  it("hysteresis allows a change from a verified source", () => {
    const state = calculateFlagState(
      [
        report({
          id: "lifeguard-1",
          sourceId: "lifeguard-1",
          color: "red",
          sourceType: "lifeguard"
        })
      ],
      {
        now,
        previousState: {
          color: "green",
          status: "confirmed",
          score: 3
        }
      }
    );

    expect(state.color).toBe("red");
    expect(state.status).toBe("confirmed");
  });

  it("keeps a weak change on hold when the same reports are recalculated", () => {
    const observations = [
      report({ color: "green", sourceType: "normal_user", sourceId: "a", reportedAt: minutesAgo(15) }),
      report({ color: "green", sourceType: "normal_user", sourceId: "b", reportedAt: minutesAgo(15) }),
      report({ color: "yellow", sourceType: "trusted_user", sourceId: "c", reportConfidence: 0.8 })
    ];
    const first = calculateFlagState(observations, {
      now,
      previousState: { color: "green", status: "confirmed" }
    });
    const second = calculateFlagState(observations, { now, previousState: first });

    expect(first).toMatchObject({ color: "green", status: "conflict" });
    expect(second).not.toMatchObject({ color: "yellow", status: "confirmed" });
  });

  it("ignores an old winning colour when a different colour has recent evidence", () => {
    const state = calculateFlagState([
      report({ color: "green", sourceType: "admin", reportedAt: minutesAgo(121) }),
      report({ color: "yellow", sourceType: "normal_user_new", distanceMeters: null })
    ], { now });

    expect(state).toMatchObject({ color: "yellow", status: "low_confidence" });
  });

  it("hysteresis allows a change from two independent recent reports", () => {
    const state = calculateFlagState(
      [
        report({
          id: "user-1",
          sourceId: "user-1",
          color: "yellow",
          sourceType: "normal_user"
        }),
        report({
          id: "user-2",
          sourceId: "user-2",
          color: "yellow",
          sourceType: "normal_user"
        })
      ],
      {
        now,
        previousState: {
          color: "green",
          status: "confirmed",
          score: 3
        }
      }
    );

    expect(state.color).toBe("yellow");
    expect(state.status).toBe("confirmed");
  });

  it("manual override returns manually_overridden", () => {
    const state = calculateFlagState([], {
      now,
      manualOverride: {
        color: "checkered",
        reason: "Teste de override"
      }
    });

    expect(state.status).toBe("manually_overridden");
    expect(state.color).toBe("checkered");
    expect(state.confidenceScore).toBe(1);
  });

  it("returns PT-PT labels for colors, states and confidence", () => {
    expect(getFlagColorLabel("green")).toBe("Verde");
    expect(getFlagColorLabel("yellow")).toBe("Amarela");
    expect(getFlagColorLabel("red")).toBe("Vermelha");
    expect(getFlagColorLabel("checkered")).toBe("Xadrez");
    expect(getFlagColorLabel("blue")).toBe("Azul");
    expect(getFlagColorLabel("no_flag_visible")).toBe("Sem bandeira visível");
    expect(getFlagColorLabel("unknown")).toBe("Desconhecida");
    expect(getFlagStateStatusLabel("candidate")).toBe("A confirmar");
    expect(getFlagStateStatusLabel("conflict")).toBe("Conflito");
    expect(getFlagStateStatusLabel("stale")).toBe("Sem dados recentes");
    expect(getConfidenceLabel(0.8)).toBe("Alta");
    expect(getConfidenceLabel(0.5)).toBe("Média");
    expect(getConfidenceLabel(0.2)).toBe("Baixa");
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

import { describe, expect, it } from "vitest";
import {
  buildModerationDedupKey,
  mapStateStatusToModerationSignal,
  shouldFlagSuspiciousReport
} from "@/domain/reputation/moderation";
import {
  reputationAdjustmentSchema,
  updateModerationQueueItemSchema
} from "@/domain/reputation/validation";

describe("moderation", () => {
  it("maps risky flag states to moderation signals", () => {
    expect(mapStateStatusToModerationSignal("conflict")).toMatchObject({
      type: "conflicting_reports",
      priority: "high"
    });
    expect(mapStateStatusToModerationSignal("low_confidence")).toMatchObject({
      type: "low_confidence_state",
      priority: "medium"
    });
    expect(mapStateStatusToModerationSignal("no_data")).toMatchObject({
      type: "stale_beach",
      priority: "high"
    });
    expect(mapStateStatusToModerationSignal("confirmed")).toBeNull();
  });

  it("flags suspicious reports by negative reputation, distance or contradiction", () => {
    expect(shouldFlagSuspiciousReport({ userReputationScore: -1 })).toBe(true);
    expect(shouldFlagSuspiciousReport({ distanceMeters: 2_001 })).toBe(true);
    expect(shouldFlagSuspiciousReport({ contradictsCurrentState: true })).toBe(
      true
    );
    expect(
      shouldFlagSuspiciousReport({
        userReputationScore: 10,
        distanceMeters: 400,
        contradictsCurrentState: false
      })
    ).toBe(false);
  });

  it("builds a stable dedupe key for moderation queue items", () => {
    const input = {
      type: "photo_review" as const,
      beachId: "beach-1",
      userId: null,
      flagReportId: "report-1",
      photoEvidenceId: "photo-1"
    };

    expect(buildModerationDedupKey(input)).toBe(buildModerationDedupKey(input));
    expect(buildModerationDedupKey(input)).toContain("photo_review");
    expect(
      buildModerationDedupKey({ type: "photo_review", beachId: "beach-1" })
    ).toBe("photo_review:beach-1:no_user:no_report:no_photo");
  });

  it("validates moderation updates", () => {
    expect(
      updateModerationQueueItemSchema.parse({
        status: "resolved",
        priority: "high",
        resolutionNote: "Resolvido após revisão manual."
      })
    ).toMatchObject({ status: "resolved", priority: "high" });

    expect(() =>
      updateModerationQueueItemSchema.parse({ status: "invalid" })
    ).toThrow();
  });

  it("validates manual reputation adjustments", () => {
    expect(
      reputationAdjustmentSchema.parse({
        points: "5",
        reason: "Contributo confirmado pela equipa."
      })
    ).toMatchObject({ points: 5 });

    expect(() =>
      reputationAdjustmentSchema.parse({ points: 80, reason: "excesso" })
    ).toThrow();
  });
});

import { describe, expect, it } from "vitest";
import { calculateFlagState } from "@/domain/flags";
import { calculateReportScore } from "@/domain/flags";
import {
  mapCalculatedStateToPrisma,
  mapDomainSourceTypeToPrismaSourceType,
  mapPrismaReportToFlagReportInput,
  mapPrismaSourceType
} from "@/lib/db/flag-mappers";

describe("flag Prisma/domain mappers", () => {
  it("maps granular domain source types to Prisma source types", () => {
    expect(mapDomainSourceTypeToPrismaSourceType("normal_user_new")).toBe(
      "normal_user"
    );
    expect(mapDomainSourceTypeToPrismaSourceType("camera_ml_high")).toBe(
      "camera_ml"
    );
    expect(mapDomainSourceTypeToPrismaSourceType("lifeguard")).toBe(
      "lifeguard"
    );
  });

  it("keeps domain source type from report metadata", () => {
    expect(
      mapPrismaSourceType("camera_ml", { domainSourceType: "camera_ml_high" })
    ).toBe("camera_ml_high");
  });

  it("maps a Prisma report shape into a domain report input", () => {
    const reportedAt = new Date("2026-06-30T12:00:00.000Z");
    const mapped = mapPrismaReportToFlagReportInput({
      id: "report-1",
      flagColor: "red",
      reportedAt,
      distanceMeters: 250,
      evidenceStatus: "photo_validated",
      reportConfidence: 0.9,
      sourceId: "source-1",
      source: {
        type: "camera_ml"
      },
      metadata: {
        domainSourceType: "camera_ml_high"
      }
    });

    expect(mapped).toEqual({
      id: "report-1",
      color: "red",
      sourceType: "camera_ml_high",
      reportedAt,
      distanceMeters: 250,
      evidence: "photo_validated",
      reportConfidence: 0.9,
      sourceId: "source-1"
    });
  });

  it("maps calculated state to Prisma persistence data", () => {
    const now = new Date("2026-06-30T12:00:00.000Z");
    const calculated = calculateFlagState(
      [
        {
          id: "report-1",
          color: "red",
          sourceType: "lifeguard",
          reportedAt: now,
          distanceMeters: 100
        }
      ],
      { now }
    );
    const data = mapCalculatedStateToPrisma(calculated, 1, null);

    expect(data).toMatchObject({
      flagColor: "red",
      status: "confirmed",
      confidenceStatus: "high",
      currentReportCount: 1,
      calculatedAt: now,
      lastChangedAt: now,
      lastConfirmedAt: now
    });
  });

  it("lets valid photo evidence increase score versus no photo", () => {
    const now = new Date("2026-06-30T12:00:00.000Z");
    const baseReport = mapPrismaReportToFlagReportInput({
      id: "report-no-photo",
      flagColor: "green",
      reportedAt: now,
      distanceMeters: 100,
      evidenceStatus: "none",
      reportConfidence: 1,
      sourceId: "source-1",
      source: { type: "normal_user" },
      metadata: {}
    });
    const photoReport = mapPrismaReportToFlagReportInput({
      id: "report-photo",
      flagColor: "green",
      reportedAt: now,
      distanceMeters: 100,
      evidenceStatus: "photo",
      reportConfidence: 1,
      sourceId: "source-1",
      source: { type: "normal_user" },
      metadata: {},
      photoEvidence: {
        evidenceTrustScore: 0.7,
        validationStatus: "pending",
        duplicateDetected: false
      }
    });

    expect(calculateReportScore(photoReport, now).score).toBeGreaterThan(
      calculateReportScore(baseReport, now).score
    );
  });

  it("does not increase evidence weight when photo evidence is rejected", () => {
    const reportedAt = new Date("2026-06-30T12:00:00.000Z");
    const mapped = mapPrismaReportToFlagReportInput({
      id: "report-rejected-photo",
      flagColor: "green",
      reportedAt,
      distanceMeters: 100,
      evidenceStatus: "photo",
      reportConfidence: 1,
      sourceId: "source-1",
      source: { type: "normal_user" },
      metadata: {},
      photoEvidence: {
        evidenceTrustScore: 0.9,
        validationStatus: "rejected",
        duplicateDetected: false
      }
    });

    expect(mapped.evidence).toBe("none");
  });
});

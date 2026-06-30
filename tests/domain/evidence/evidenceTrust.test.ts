import { describe, expect, it } from "vitest";
import {
  calculateEvidenceTrustScore,
  validatePhotoFileMetadata
} from "@/domain/evidence/evidenceTrust";

describe("photo evidence trust", () => {
  const now = new Date("2026-06-30T12:00:00.000Z");

  it("accepts valid image metadata", () => {
    const result = validatePhotoFileMetadata({
      mimeType: "image/jpeg",
      fileSizeBytes: 1024
    });

    expect(result.valid).toBe(true);
  });

  it("rejects unsupported, empty or oversized files", () => {
    expect(
      validatePhotoFileMetadata({
        mimeType: "application/pdf",
        fileSizeBytes: 1024
      }).valid
    ).toBe(false);
    expect(
      validatePhotoFileMetadata({
        mimeType: "image/png",
        fileSizeBytes: 0
      }).valid
    ).toBe(false);
    expect(
      validatePhotoFileMetadata({
        mimeType: "image/webp",
        fileSizeBytes: 9 * 1024 * 1024
      }).valid
    ).toBe(false);
  });

  it("gives recent nearby photos a higher trust score", () => {
    const score = calculateEvidenceTrustScore({
      submittedAtServer: now,
      fileLastModifiedAt: minutesAgo(2),
      distanceToBeachMeters: 200,
      locationAccuracyMeters: 50,
      duplicateDetected: false,
      mimeType: "image/jpeg",
      fileSizeBytes: 1024
    });

    expect(score).toBe(1);
  });

  it("reduces trust for old photos", () => {
    const score = calculateEvidenceTrustScore({
      submittedAtServer: now,
      fileLastModifiedAt: minutesAgo(180),
      duplicateDetected: false,
      mimeType: "image/jpeg",
      fileSizeBytes: 1024
    });

    expect(score).toBeLessThan(0.4);
  });

  it("reduces trust for duplicated photos", () => {
    const duplicateScore = calculateEvidenceTrustScore({
      submittedAtServer: now,
      fileLastModifiedAt: minutesAgo(2),
      distanceToBeachMeters: 200,
      locationAccuracyMeters: 50,
      duplicateDetected: true,
      mimeType: "image/jpeg",
      fileSizeBytes: 1024
    });

    expect(duplicateScore).toBeLessThan(1);
  });

  function minutesAgo(minutes: number): Date {
    return new Date(now.getTime() - minutes * 60_000);
  }
});

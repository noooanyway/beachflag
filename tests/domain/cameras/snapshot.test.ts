import { describe, expect, it } from "vitest";
import {
  assertCameraCanCapture,
  mapUsabilityStatusToIsUsable,
  validateCameraSnapshotFileMetadata
} from "@/domain/cameras/snapshot";

describe("camera snapshot rules", () => {
  it("accepts valid snapshot image metadata", () => {
    expect(
      validateCameraSnapshotFileMetadata({
        mimeType: "image/jpeg",
        fileSizeBytes: 1024
      }).valid
    ).toBe(true);
  });

  it("rejects unsupported, empty and oversized snapshot files", () => {
    expect(
      validateCameraSnapshotFileMetadata({
        mimeType: "application/pdf",
        fileSizeBytes: 1024
      }).valid
    ).toBe(false);
    expect(
      validateCameraSnapshotFileMetadata({
        mimeType: "image/png",
        fileSizeBytes: 0
      }).valid
    ).toBe(false);
    expect(
      validateCameraSnapshotFileMetadata({
        mimeType: "image/webp",
        fileSizeBytes: 9 * 1024 * 1024
      }).valid
    ).toBe(false);
  });

  it("blocks capture for inactive cameras", () => {
    expect(() =>
      assertCameraCanCapture({
        isActive: false,
        snapshotUrl: "https://example.com/snapshot.jpg"
      })
    ).toThrow("A câmara está inativa.");
  });

  it("blocks capture when snapshotUrl is missing", () => {
    expect(() =>
      assertCameraCanCapture({
        isActive: true,
        snapshotUrl: null
      })
    ).toThrow("A câmara não tem snapshotUrl configurada.");
  });

  it("maps usabilityStatus to isUsable", () => {
    expect(mapUsabilityStatusToIsUsable("pending")).toBeNull();
    expect(mapUsabilityStatusToIsUsable("usable")).toBe(true);
    expect(mapUsabilityStatusToIsUsable("unusable")).toBe(false);
  });
});

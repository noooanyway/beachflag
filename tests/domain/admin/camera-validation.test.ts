import { describe, expect, it } from "vitest";
import {
  createAdminCameraSchema,
  updateAdminCameraSchema,
  updateCameraSnapshotSchema
} from "@/domain/admin/validation";

describe("admin camera validation", () => {
  it("validates camera creation input", () => {
    const result = createAdminCameraSchema.parse({
      beachId: "beach-1",
      name: "Câmara principal",
      snapshotUrl: "https://example.com/snapshot.jpg",
      streamUrl: "https://example.com/live",
      mode: "fixed",
      isActive: true,
      roiMetadata: {
        flagPole: { x: 10, y: 20, width: 30, height: 40 }
      }
    });

    expect(result.mode).toBe("fixed");
    expect(result.snapshotUrl).toBe("https://example.com/snapshot.jpg");
  });

  it("rejects invalid camera URLs", () => {
    expect(() =>
      createAdminCameraSchema.parse({
        beachId: "beach-1",
        name: "Câmara principal",
        snapshotUrl: "not-a-url"
      })
    ).toThrow();
  });

  it("validates partial camera edits", () => {
    expect(
      updateAdminCameraSchema.parse({
        isActive: false
      })
    ).toEqual({ isActive: false });
    expect(updateAdminCameraSchema.parse({})).toEqual({});
  });

  it("validates snapshot usability and observed flag color updates", () => {
    const result = updateCameraSnapshotSchema.parse({
      usabilityStatus: "usable",
      observedFlagColor: "yellow"
    });

    expect(result.usabilityStatus).toBe("usable");
    expect(result.observedFlagColor).toBe("yellow");
  });
});

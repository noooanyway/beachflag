import { describe, expect, it } from "vitest";
import {
  createAdminCameraSchema,
  updateAdminCameraSchema,
  updateCameraSnapshotSchema
} from "@/domain/admin/validation";

describe("admin camera validation", () => {
  it("allows explicit public viewing without validating an invisible flag for ML", () => {
    const input = { beachId: "beach", name: "Panorama", sourcePageUrl: "https://beachcam.meo.pt/livecams/praia-da-gale/", isActive: true,
      publicPlaybackEnabled: true, usagePermission: "allowed", flagVisibility: "not_visible" };
    expect(createAdminCameraSchema.safeParse(input).success).toBe(true);
    expect(createAdminCameraSchema.safeParse({ ...input, usagePermission: "unknown" }).success).toBe(false);
    expect(createAdminCameraSchema.safeParse({ ...input, catalogueStatus: "validated" }).success).toBe(false);
    expect(createAdminCameraSchema.safeParse({ ...input, isActive: false }).success).toBe(false);
  });
  it("stores a candidate from the source page without knowing image or video addresses", () => {
    expect(createAdminCameraSchema.parse({ beachId: "beach", name: "Fonte candidata", sourcePageUrl: "https://example.test/webcam" }))
      .toMatchObject({ catalogueStatus: "candidate", flagVisibility: "unknown", usagePermission: "unknown", isActive: false });
  });
  it("requires reviewed evidence before marking a source validated", () => {
    const candidate = { beachId: "beach", name: "Fonte candidata", catalogueStatus: "validated" };
    expect(createAdminCameraSchema.safeParse(candidate).success).toBe(false);
    expect(createAdminCameraSchema.safeParse({ ...candidate, snapshotUrl: "https://example.test/a.jpg", flagVisibility: "visible", usagePermission: "allowed" }).success).toBe(true);
  });
  it.each(["javascript:alert(1)", "file:///etc/passwd", "ftp://example.test/webcam", "https://user:password@example.test/webcam"])("rejects unsafe catalogue URL %s", (sourcePageUrl) => {
    expect(createAdminCameraSchema.safeParse({ beachId: "beach", name: "Fonte", sourcePageUrl }).success).toBe(false);
  });
  it("does not allow discarded or denied sources to remain active", () => {
    expect(createAdminCameraSchema.safeParse({ beachId: "beach", name: "Fonte", catalogueStatus: "discarded", isActive: true }).success).toBe(false);
    expect(createAdminCameraSchema.safeParse({ beachId: "beach", name: "Fonte", usagePermission: "denied", isActive: true }).success).toBe(false);
  });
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

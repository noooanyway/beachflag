import { describe, expect, it } from "vitest";
import { normalizedFlagRoiSchema, parseOptionalRoiMetadata } from "@/domain/cameras/roi";
import { updateAdminCameraSchema } from "@/domain/admin/validation";

describe("camera ROI metadata", () => {
  it("validates normalized coordinates through the administrative write schema", () => {
    const roi = { coordinateSystem: "normalized", x: 0.2, y: 0.1, width: 0.1, height: 0.3 };
    expect(normalizedFlagRoiSchema.parse(roi)).toEqual(roi);
    expect(updateAdminCameraSchema.parse({ roiMetadata: roi }).roiMetadata).toEqual(roi);
  });
  it.each([
    { x: -0.1 }, { y: 1.1 }, { width: 0 }, { height: -0.1 },
    { x: 0.9, width: 0.2 }, { y: 0.9, height: 0.2 }, { coordinateSystem: "pixels" },
  ])("rejects invalid normalized ROI %j", (overrides) => {
    expect(() => updateAdminCameraSchema.parse({ roiMetadata: {
      coordinateSystem: "normalized", x: 0.1, y: 0.1, width: 0.2, height: 0.2, ...overrides,
    } })).toThrow();
  });
  it("accepts empty ROI metadata", () => {
    expect(parseOptionalRoiMetadata("")).toBeNull();
    expect(parseOptionalRoiMetadata(null)).toBeNull();
  });

  it("accepts valid object JSON", () => {
    expect(
      parseOptionalRoiMetadata('{"flagPole":{"x":820,"y":140,"width":90,"height":120}}')
    ).toEqual({
      flagPole: {
        x: 820,
        y: 140,
        width: 90,
        height: 120
      }
    });
  });

  it("rejects invalid JSON and arrays", () => {
    expect(() => parseOptionalRoiMetadata("{invalid")).toThrow(
      "A metadata ROI tem de ser JSON válido."
    );
    expect(() => parseOptionalRoiMetadata("[]")).toThrow();
  });
});

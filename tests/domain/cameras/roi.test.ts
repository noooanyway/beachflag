import { describe, expect, it } from "vitest";
import { parseOptionalRoiMetadata } from "@/domain/cameras/roi";

describe("camera ROI metadata", () => {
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

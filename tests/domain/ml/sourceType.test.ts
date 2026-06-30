import { describe, expect, it } from "vitest";
import {
  mapMLConfidenceToLevel,
  mapMLConfidenceToSourceType
} from "@/domain/ml/sourceType";

describe("ML confidence source mapping", () => {
  it("maps low confidence to camera_ml_low", () => {
    expect(mapMLConfidenceToSourceType(0.49)).toBe("camera_ml_low");
    expect(mapMLConfidenceToLevel(0.49)).toBe("low");
  });

  it("maps medium confidence to camera_ml_medium", () => {
    expect(mapMLConfidenceToSourceType(0.5)).toBe("camera_ml_medium");
    expect(mapMLConfidenceToLevel(0.5)).toBe("medium");
  });

  it("maps high confidence to camera_ml_high", () => {
    expect(mapMLConfidenceToSourceType(0.8)).toBe("camera_ml_high");
    expect(mapMLConfidenceToLevel(0.8)).toBe("high");
  });
});

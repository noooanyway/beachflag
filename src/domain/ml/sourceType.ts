import type { SourceType } from "@/domain/flags";

export function mapMLConfidenceToSourceType(confidence: number): SourceType {
  if (confidence >= 0.8) {
    return "camera_ml_high";
  }

  if (confidence >= 0.5) {
    return "camera_ml_medium";
  }

  return "camera_ml_low";
}

export function mapMLConfidenceToLevel(
  confidence: number
): "low" | "medium" | "high" {
  if (confidence >= 0.8) {
    return "high";
  }

  if (confidence >= 0.5) {
    return "medium";
  }

  return "low";
}

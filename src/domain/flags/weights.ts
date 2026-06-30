import type { EvidenceType, SourceType } from "./types";

export const SOURCE_WEIGHTS: Record<SourceType, number> = {
  normal_user_new: 0.4,
  normal_user: 0.7,
  trusted_user: 1.5,
  lifeguard: 3,
  concessionaire: 3,
  municipality: 3,
  admin: 10,
  camera_ml_low: 0.4,
  camera_ml_medium: 0.8,
  camera_ml_high: 1.2,
  camera_manual: 1.5,
  system: 1
};

export const EVIDENCE_WEIGHTS: Record<EvidenceType, number> = {
  none: 1,
  photo: 1.4,
  photo_validated: 2
};

export function getSourceWeight(sourceType: SourceType): number {
  return SOURCE_WEIGHTS[sourceType];
}

export function getTimeWeight(reportTime: Date, now: Date): number {
  const ageInMinutes = Math.max(
    0,
    (now.getTime() - reportTime.getTime()) / 60_000
  );

  if (ageInMinutes <= 10) {
    return 1;
  }

  if (ageInMinutes <= 30) {
    return 0.7;
  }

  if (ageInMinutes <= 60) {
    return 0.3;
  }

  if (ageInMinutes <= 120) {
    return 0.1;
  }

  return 0.02;
}

export function getDistanceWeight(
  distanceMeters: number | null | undefined
): number {
  if (distanceMeters === null || distanceMeters === undefined) {
    return 0.4;
  }

  if (distanceMeters <= 500) {
    return 1;
  }

  if (distanceMeters <= 2_000) {
    return 0.6;
  }

  return 0.2;
}

export function getEvidenceWeight(evidence: EvidenceType = "none"): number {
  return EVIDENCE_WEIGHTS[evidence];
}

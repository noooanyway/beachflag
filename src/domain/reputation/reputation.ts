import type { SourceType } from "@/domain/flags";

export const REPUTATION_MIN = -100;
export const REPUTATION_MAX = 1000;

export const reputationEventPoints = {
  report_confirmed: 2,
  report_helped_change: 4,
  report_disagreed_with_consensus: -1,
  report_rejected: -5,
  photo_validated: 2,
  photo_rejected: -2,
  moderator_adjustment: 0,
  abuse_penalty: -10,
  trusted_promotion: 5
} as const;

export type ReputationEventType = keyof typeof reputationEventPoints;

const OFFICIAL_SOURCE_TYPES = new Set<SourceType>([
  "admin",
  "lifeguard",
  "concessionaire",
  "municipality"
]);

export function getReputationPoints(
  type: ReputationEventType,
  manualPoints?: number
) {
  return type === "moderator_adjustment"
    ? clampManualAdjustment(manualPoints ?? 0)
    : reputationEventPoints[type];
}

export function applyReputationDelta(currentScore: number, points: number) {
  return clampReputation(currentScore + points);
}

export function clampReputation(score: number) {
  if (!Number.isFinite(score)) {
    return 0;
  }

  return Math.max(REPUTATION_MIN, Math.min(REPUTATION_MAX, Math.round(score)));
}

export function getReputationMultiplier(input: {
  reputationScore?: number | null;
  sourceType: SourceType;
  isAuthenticated: boolean;
}) {
  if (!input.isAuthenticated || OFFICIAL_SOURCE_TYPES.has(input.sourceType)) {
    return 1;
  }

  const reputation = input.reputationScore ?? 0;

  if (reputation < 0) {
    return 0.6;
  }

  if (reputation < 20) {
    return 1;
  }

  if (reputation < 100) {
    return 1.1;
  }

  return 1.2;
}

export function applyReputationMultiplierToConfidence(
  reportConfidence: number,
  multiplier: number
) {
  return Math.max(0, Math.min(1, reportConfidence * multiplier));
}

function clampManualAdjustment(points: number) {
  if (!Number.isFinite(points)) {
    return 0;
  }

  return Math.max(-50, Math.min(50, Math.round(points)));
}

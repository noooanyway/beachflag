export const moderationQueueTypes = [
  "suspicious_report",
  "conflicting_reports",
  "photo_review",
  "abuse_pattern",
  "stale_beach",
  "low_confidence_state"
] as const;

export const moderationQueueStatuses = [
  "open",
  "in_review",
  "resolved",
  "dismissed"
] as const;

export const moderationPriorities = ["low", "medium", "high", "urgent"] as const;

export type ModerationQueueType = (typeof moderationQueueTypes)[number];
export type ModerationQueueStatus = (typeof moderationQueueStatuses)[number];
export type ModerationPriority = (typeof moderationPriorities)[number];

export function mapStateStatusToModerationSignal(status: string | null | undefined):
  | {
      type: ModerationQueueType;
      priority: ModerationPriority;
      reason: string;
    }
  | null {
  if (status === "conflict") {
    return {
      type: "conflicting_reports",
      priority: "high",
      reason: "Praia com reports conflituosos."
    };
  }

  if (status === "low_confidence") {
    return {
      type: "low_confidence_state",
      priority: "medium",
      reason: "Estado com confiança baixa."
    };
  }

  if (status === "candidate") {
    return {
      type: "conflicting_reports",
      priority: "medium",
      reason: "Estado candidato a confirmar."
    };
  }

  if (status === "stale" || status === "no_data") {
    return {
      type: "stale_beach",
      priority: status === "no_data" ? "high" : "medium",
      reason:
        status === "no_data"
          ? "Praia sem dados recentes."
          : "Praia com dados antigos."
    };
  }

  return null;
}

export function shouldFlagSuspiciousReport(input: {
  userReputationScore?: number | null;
  distanceMeters?: number | null;
  contradictsCurrentState?: boolean;
}) {
  return Boolean(
    (typeof input.userReputationScore === "number" &&
      input.userReputationScore < 0) ||
      (typeof input.distanceMeters === "number" && input.distanceMeters > 2_000) ||
      input.contradictsCurrentState
  );
}

export function buildModerationDedupKey(input: {
  type: ModerationQueueType;
  beachId?: string | null;
  userId?: string | null;
  flagReportId?: string | null;
  photoEvidenceId?: string | null;
}) {
  return [
    input.type,
    input.beachId ?? "no_beach",
    input.userId ?? "no_user",
    input.flagReportId ?? "no_report",
    input.photoEvidenceId ?? "no_photo"
  ].join(":");
}

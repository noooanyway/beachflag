export type FlagColor =
  | "green"
  | "yellow"
  | "red"
  | "checkered"
  | "blue"
  | "no_flag_visible"
  | "unknown";

export type SourceType =
  | "normal_user_new"
  | "normal_user"
  | "trusted_user"
  | "lifeguard"
  | "concessionaire"
  | "municipality"
  | "admin"
  | "camera_ml_low"
  | "camera_ml_medium"
  | "camera_ml_high"
  | "camera_manual"
  | "system";

export type ConfidenceStatus =
  | "high"
  | "medium"
  | "low"
  | "confirming"
  | "conflict"
  | "stale"
  | "no_data";

export type FlagStateStatus =
  | "confirmed"
  | "candidate"
  | "conflict"
  | "low_confidence"
  | "stale"
  | "no_data"
  | "manually_overridden";

export type EvidenceType = "none" | "photo" | "photo_validated";

export interface FlagReportInput {
  id?: string;
  color: FlagColor;
  sourceType: SourceType;
  reportedAt: Date;
  distanceMeters?: number | null;
  evidence?: EvidenceType;
  reportConfidence?: number;
  sourceId?: string;
  /** False when the source's identity cannot support an independent confirmation. */
  confirmationEligible?: boolean;
}

export interface ScoredFlagReport extends FlagReportInput {
  evidence: EvidenceType;
  reportConfidence: number;
  sourceWeight: number;
  timeWeight: number;
  distanceWeight: number;
  evidenceWeight: number;
  score: number;
}

export interface AggregatedColorScore {
  color: FlagColor;
  score: number;
  reports: ScoredFlagReport[];
  independentRecentSourceCount: number;
}

export interface PreviousFlagState {
  color: FlagColor;
  status: FlagStateStatus;
  score?: number;
}

export interface ManualOverrideInput {
  color: FlagColor;
  reason?: string;
}

export interface CalculateFlagStateOptions {
  now?: Date;
  previousState?: PreviousFlagState;
  manualOverride?: ManualOverrideInput;
}

export interface CalculatedFlagState {
  color: FlagColor;
  status: FlagStateStatus;
  confidenceStatus: ConfidenceStatus;
  confidenceScore: number;
  score: number;
  calculatedAt: Date;
  aggregatedScores: AggregatedColorScore[];
  winningScore?: AggregatedColorScore;
  runnerUpScore?: AggregatedColorScore;
  explanation: string[];
}

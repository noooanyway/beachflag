import type {
  ConfidenceStatus as PrismaConfidenceStatus,
  EvidenceStatus as PrismaEvidenceStatus,
  FlagColor as PrismaFlagColor,
  FlagStateStatus as PrismaFlagStateStatus,
  PhotoEvidenceValidationStatus as PrismaPhotoEvidenceValidationStatus,
  SourceType as PrismaSourceType
} from "@prisma/client";
import type {
  CalculatedFlagState,
  EvidenceType,
  FlagColor,
  FlagReportInput,
  SourceType
} from "@/domain/flags";
import {
  applyReputationMultiplierToConfidence,
  getReputationMultiplier
} from "@/domain/reputation/reputation";

const DOMAIN_SOURCE_TYPES = new Set<SourceType>([
  "normal_user_new",
  "normal_user",
  "trusted_user",
  "lifeguard",
  "concessionaire",
  "municipality",
  "admin",
  "camera_ml_low",
  "camera_ml_medium",
  "camera_ml_high",
  "camera_manual",
  "system"
]);

export interface PrismaReportLike {
  id: string;
  flagColor: PrismaFlagColor | string;
  reportedAt: Date;
  distanceMeters: number | null;
  evidenceStatus: PrismaEvidenceStatus | string;
  reportConfidence: number;
  sourceId: string;
  source: {
    type: PrismaSourceType | string;
  };
  user?: {
    id: string;
    reputationScore: number;
  } | null;
  photoEvidence?: {
    evidenceTrustScore: number;
    validationStatus: PrismaPhotoEvidenceValidationStatus | string;
    duplicateDetected: boolean;
  } | null;
  metadata: unknown;
}

export interface PrismaFlagStateLike {
  flagColor: PrismaFlagColor | string;
  status: PrismaFlagStateStatus | string;
  confidenceStatus: PrismaConfidenceStatus | string;
  confidenceScore?: number | null;
  observedAt?: Date | null;
  validUntil?: Date | null;
  lastObservedColor?: PrismaFlagColor | null;
  lastObservedAt?: Date | null;
  lastConfirmedColor?: PrismaFlagColor | null;
  score: number;
  currentReportCount: number;
  calculatedAt: Date;
  lastChangedAt: Date | null;
  lastConfirmedAt: Date | null;
  explanation: unknown;
}

export function mapPrismaReportToFlagReportInput(
  report: PrismaReportLike
): FlagReportInput {
  return {
    id: report.id,
    color: report.flagColor as FlagColor,
    sourceType: mapPrismaSourceType(report.source.type, report.metadata),
    reportedAt: report.reportedAt,
    distanceMeters: report.distanceMeters,
    evidence: mapPhotoEvidenceToEvidenceType(report),
    reportConfidence: mapPhotoEvidenceToReportConfidence(report),
    sourceId: report.sourceId
  };
}

export function mapDomainSourceTypeToPrismaSourceType(
  sourceType: SourceType
): PrismaSourceType {
  if (sourceType === "normal_user_new") {
    return "normal_user";
  }

  if (
    sourceType === "camera_ml_low" ||
    sourceType === "camera_ml_medium" ||
    sourceType === "camera_ml_high"
  ) {
    return "camera_ml";
  }

  return sourceType as PrismaSourceType;
}

export function mapPrismaSourceType(
  sourceType: PrismaSourceType | string,
  metadata?: unknown
): SourceType {
  const domainSourceType = readStringMetadata(metadata, "domainSourceType");

  if (isDomainSourceType(domainSourceType)) {
    return domainSourceType;
  }

  if (sourceType === "camera_ml") {
    return "camera_ml_medium";
  }

  return sourceType as SourceType;
}

export function mapCalculatedStateToPrisma(
  calculatedState: CalculatedFlagState,
  reportCount: number,
  existingState?: PrismaFlagStateLike | null
) {
  const colorChanged =
    !existingState || existingState.flagColor !== calculatedState.color;
  const isConfirmed =
    calculatedState.status === "confirmed" ||
    calculatedState.status === "manually_overridden";

  return {
    flagColor: calculatedState.color as PrismaFlagColor,
    status: calculatedState.status as PrismaFlagStateStatus,
    confidenceStatus:
      calculatedState.confidenceStatus as PrismaConfidenceStatus,
    confidenceScore: calculatedState.confidenceScore,
    score: Number.isFinite(calculatedState.score) ? calculatedState.score : 0,
    currentReportCount: reportCount,
    calculatedAt: calculatedState.calculatedAt,
    lastChangedAt: colorChanged
      ? calculatedState.calculatedAt
      : existingState?.lastChangedAt ?? calculatedState.calculatedAt,
    lastConfirmedAt: isConfirmed
      ? calculatedState.calculatedAt
      : existingState?.lastConfirmedAt ?? null,
    lastConfirmedColor: calculatedState.status === "confirmed"
      ? calculatedState.color as PrismaFlagColor
      : existingState?.lastConfirmedColor ?? null,
    explanation: {
      explanation: calculatedState.explanation,
      leadingSourceSummary: summarizeLeadingSources(calculatedState),
      scoresByColor: calculatedState.aggregatedScores.map((score) => ({
        color: score.color,
        score: score.score,
        reportCount: score.reports.length,
        independentRecentSourceCount: score.independentRecentSourceCount
      }))
    }
  };
}

export function serializeCalculatedState(
  calculatedState: CalculatedFlagState,
  reportCount: number,
  persistedState?: PrismaFlagStateLike | null
) {
  return {
    currentColor: calculatedState.status === "stale" ? "unknown" : calculatedState.color,
    observedAt: persistedState?.observedAt ?? null,
    validUntil: persistedState?.validUntil ?? null,
    lastObservedColor: persistedState?.lastObservedColor ?? null,
    lastObservedAt: persistedState?.lastObservedAt ?? null,
    confidenceScore: calculatedState.confidenceScore,
    confidenceStatus: calculatedState.confidenceStatus,
    status: calculatedState.status,
    lastChangedAt: persistedState?.lastChangedAt ?? calculatedState.calculatedAt,
    lastConfirmedAt: persistedState?.lastConfirmedAt ?? null,
    calculatedAt: calculatedState.calculatedAt,
    calculatedFromReportCount: reportCount,
    leadingSourceSummary: summarizeLeadingSources(calculatedState),
    scoresByColor: calculatedState.aggregatedScores.map((score) => ({
      color: score.color,
      score: score.score,
      reportCount: score.reports.length,
      independentRecentSourceCount: score.independentRecentSourceCount
    }))
  };
}

export function serializePersistedState(state: PrismaFlagStateLike | null) {
  if (!state) {
    return null;
  }

  const explanation = parseExplanation(state.explanation);

  return {
    currentColor: state.status === "stale" ? "unknown" : state.flagColor,
    confidenceScore: state.confidenceScore ?? 0,
    observedAt: state.observedAt ?? null,
    validUntil: state.validUntil ?? null,
    lastObservedColor: state.lastObservedColor ?? null,
    lastObservedAt: state.lastObservedAt ?? null,
    confidenceStatus: state.confidenceStatus,
    status: state.status,
    lastChangedAt: state.lastChangedAt,
    lastConfirmedAt: state.lastConfirmedAt,
    calculatedAt: state.calculatedAt,
    calculatedFromReportCount: state.currentReportCount,
    leadingSourceSummary: explanation.leadingSourceSummary ?? [],
    scoresByColor: explanation.scoresByColor ?? []
  };
}

export function isDomainSourceType(value: unknown): value is SourceType {
  return typeof value === "string" && DOMAIN_SOURCE_TYPES.has(value as SourceType);
}

function summarizeLeadingSources(calculatedState: CalculatedFlagState) {
  const sourceCounts = new Map<SourceType, number>();

  const displayedColor = calculatedState.aggregatedScores.find(
    (score) => score.color === calculatedState.color
  );
  for (const report of displayedColor?.reports ?? []) {
    sourceCounts.set(report.sourceType, (sourceCounts.get(report.sourceType) ?? 0) + 1);
  }

  return Array.from(sourceCounts.entries()).map(([sourceType, count]) => ({
    sourceType,
    count
  }));
}

function readStringMetadata(metadata: unknown, key: string): string | undefined {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return undefined;
  }

  const value = (metadata as Record<string, unknown>)[key];

  return typeof value === "string" ? value : undefined;
}

function parseExplanation(explanation: unknown): {
  leadingSourceSummary?: unknown[];
  scoresByColor?: unknown[];
} {
  if (!explanation || typeof explanation !== "object" || Array.isArray(explanation)) {
    return {};
  }

  const value = explanation as Record<string, unknown>;

  return {
    leadingSourceSummary: Array.isArray(value.leadingSourceSummary)
      ? value.leadingSourceSummary
      : undefined,
    scoresByColor: Array.isArray(value.scoresByColor)
      ? value.scoresByColor
      : undefined
  };
}

function mapPhotoEvidenceToEvidenceType(report: PrismaReportLike): EvidenceType {
  if (!report.photoEvidence) {
    return report.evidenceStatus as EvidenceType;
  }

  if (
    report.photoEvidence.validationStatus === "rejected" ||
    report.photoEvidence.duplicateDetected
  ) {
    return "none";
  }

  if (
    report.photoEvidence.validationStatus === "admin_validated" ||
    report.photoEvidence.validationStatus === "auto_validated"
  ) {
    return "photo_validated";
  }

  return "photo";
}

function mapPhotoEvidenceToReportConfidence(report: PrismaReportLike): number {
  const sourceType = mapPrismaSourceType(report.source.type, report.metadata);
  if (!report.photoEvidence || report.photoEvidence.validationStatus === "rejected") {
    return applyReputationMultiplierToConfidence(
      report.reportConfidence,
      getReputationMultiplier({
        reputationScore: report.user?.reputationScore,
        sourceType,
        isAuthenticated: Boolean(report.user)
      })
    );
  }

  const multiplier = report.photoEvidence.duplicateDetected
    ? 1 + Math.min(report.photoEvidence.evidenceTrustScore, 0.25) * 0.2
    : 1 + report.photoEvidence.evidenceTrustScore * 0.25;

  const evidenceAdjustedConfidence = Math.min(
    1,
    report.reportConfidence * multiplier
  );

  return applyReputationMultiplierToConfidence(
    evidenceAdjustedConfidence,
    getReputationMultiplier({
      reputationScore: report.user?.reputationScore,
      sourceType,
      isAuthenticated: Boolean(report.user)
    })
  );
}

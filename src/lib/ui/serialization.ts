import type { PublicFlagState, PublicReport } from "./types";

export function serializePublicState(value: unknown): PublicFlagState | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const state = value as Record<string, unknown>;

  return {
    currentColor: readString(state.currentColor, "unknown"),
    confidenceScore: readNumber(state.confidenceScore, 0),
    explanation: readArray(state.explanation).filter((item): item is string => typeof item === "string"),
    confidenceStatus: readString(state.confidenceStatus, "no_data"),
    status: readString(state.status, "no_data"),
    lastChangedAt: serializeDateLike(state.lastChangedAt),
    lastConfirmedAt: serializeDateLike(state.lastConfirmedAt),
    calculatedAt: serializeDateLike(state.calculatedAt),
    validUntil: serializeDateLike(state.validUntil),
    observedAt: serializeDateLike(state.observedAt),
    lastObservedAt: serializeDateLike(state.lastObservedAt),
    lastObservedColor: readOptionalString(state.lastObservedColor) ?? null,
    calculatedFromReportCount: readNumber(state.calculatedFromReportCount, 0),
    leadingSourceSummary: readArray(state.leadingSourceSummary).map((item) => {
      const source = item as Record<string, unknown>;

      return {
        sourceType: readString(source.sourceType, "system"),
        count: readNumber(source.count, 0)
      };
    }),
    scoresByColor: readArray(state.scoresByColor).map((item) => {
      const score = item as Record<string, unknown>;

      return {
        color: readString(score.color, "unknown"),
        score: readNumber(score.score, 0),
        reportCount: readNumber(score.reportCount, 0),
        independentRecentSourceCount: readNumber(
          score.independentRecentSourceCount,
          0
        )
      };
    })
  };
}

export function serializePublicReports(reports: unknown[]): PublicReport[] {
  return reports.map((report) => {
    const value = report as Record<string, unknown>;

    return {
      id: readString(value.id, ""),
      beachId: readString(value.beachId, ""),
      color: readString(value.color, "unknown"),
      sourceType: readString(value.sourceType, "system"),
      reportedAt: serializeDateLike(value.reportedAt) ?? new Date(0).toISOString(),
      createdAt: serializeDateLike(value.createdAt) ?? undefined,
      evidenceStatus: readOptionalString(value.evidenceStatus),
      evidencePhotoUrl: readOptionalString(value.evidencePhotoUrl),
      reportConfidence:
        typeof value.reportConfidence === "number"
          ? value.reportConfidence
          : undefined,
      distanceMeters:
        typeof value.distanceMeters === "number" ? value.distanceMeters : null,
      note: readOptionalString(value.note),
      photoEvidence: serializePublicPhotoEvidence(value.photoEvidence)
    };
  });
}

function serializePublicPhotoEvidence(value: unknown): PublicReport["photoEvidence"] {
  if (!value || typeof value !== "object") {
    return null;
  }

  const evidence = value as Record<string, unknown>;

  return {
    id: readString(evidence.id, ""),
    fileUrl: readString(evidence.fileUrl, ""),
    evidenceTrustScore: readNumber(evidence.evidenceTrustScore, 0),
    validationStatus: readString(evidence.validationStatus, "pending"),
    duplicateDetected: Boolean(evidence.duplicateDetected),
    distanceToBeachMeters:
      typeof evidence.distanceToBeachMeters === "number"
        ? evidence.distanceToBeachMeters
        : null,
    fileLastModifiedAt: serializeDateLike(evidence.fileLastModifiedAt),
    submittedAtServer:
      serializeDateLike(evidence.submittedAtServer) ?? new Date(0).toISOString()
  };
}

function readString(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
}

function readOptionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function readNumber(value: unknown, fallback: number): number {
  return typeof value === "number" ? value : fallback;
}

function readArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function serializeDateLike(value: unknown): string | null {
  if (value instanceof Date) {
    return value.toISOString();
  }

  if (typeof value === "string") {
    return value;
  }

  return null;
}

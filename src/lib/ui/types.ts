export interface PublicFlagState {
  currentColor: string;
  confidenceScore: number;
  confidenceStatus: string;
  status: string;
  lastChangedAt: string | null;
  lastConfirmedAt: string | null;
  calculatedAt: string | null;
  calculatedFromReportCount: number;
  leadingSourceSummary: Array<{
    sourceType: string;
    count: number;
  }>;
  scoresByColor: Array<{
    color: string;
    score: number;
    reportCount: number;
    independentRecentSourceCount: number;
  }>;
}

export interface PublicReport {
  id: string;
  beachId: string;
  color: string;
  sourceType: string;
  reportedAt: string;
  createdAt?: string;
  evidenceStatus?: string;
  evidencePhotoUrl?: string | null;
  reportConfidence?: number;
  distanceMeters?: number | null;
  note?: string;
}

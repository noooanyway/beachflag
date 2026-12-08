import {
  getDistanceWeight,
  getEvidenceWeight,
  getSourceWeight,
  getTimeWeight
} from "./weights";
import type {
  AggregatedColorScore,
  FlagReportInput,
  ScoredFlagReport
} from "./types";

export const RECENT_REPORT_WINDOW_MINUTES = 30;
export const CONFLICT_RELATIVE_DIFFERENCE_THRESHOLD = 0.2;
export const MIN_RELEVANT_CONFLICT_SCORE = 0.5;
export const HIGH_ABSOLUTE_SCORE = 3;

export function calculateReportScore(
  report: FlagReportInput,
  now: Date
): ScoredFlagReport {
  const evidence = report.evidence ?? "none";
  const reportConfidence = report.reportConfidence ?? 1;
  const sourceWeight = getSourceWeight(report.sourceType);
  const timeWeight = getTimeWeight(report.reportedAt, now);
  const distanceWeight = getDistanceWeight(report.distanceMeters);
  const evidenceWeight = getEvidenceWeight(evidence);
  const score =
    sourceWeight *
    timeWeight *
    distanceWeight *
    evidenceWeight *
    reportConfidence;

  return {
    ...report,
    evidence,
    reportConfidence,
    sourceWeight,
    timeWeight,
    distanceWeight,
    evidenceWeight,
    score
  };
}

export function aggregateScoresByColor(
  reports: FlagReportInput[],
  now: Date
): AggregatedColorScore[] {
  const scoresByColor = new Map<string, AggregatedColorScore>();

  for (const report of reports) {
    const scoredReport = calculateReportScore(report, now);
    const current = scoresByColor.get(scoredReport.color) ?? {
      color: scoredReport.color,
      score: 0,
      reports: [],
      independentRecentSourceCount: 0
    };

    current.score += scoredReport.score;
    current.reports.push(scoredReport);
    scoresByColor.set(scoredReport.color, current);
  }

  return Array.from(scoresByColor.values())
    .map((score) => ({
      ...score,
      independentRecentSourceCount: countIndependentRecentSources(
        score.reports,
        now
      )
    }))
    .sort((a, b) => b.score - a.score);
}

export function detectConflict(
  aggregatedScores: AggregatedColorScore[]
): boolean {
  const [winner, runnerUp] = aggregatedScores;

  if (!winner || !runnerUp) {
    return false;
  }

  if (
    winner.score < MIN_RELEVANT_CONFLICT_SCORE ||
    runnerUp.score < MIN_RELEVANT_CONFLICT_SCORE
  ) {
    return false;
  }

  const relativeDifference = (winner.score - runnerUp.score) / winner.score;

  return relativeDifference < CONFLICT_RELATIVE_DIFFERENCE_THRESHOLD;
}

export function calculateConfidenceScore(
  aggregatedScores: AggregatedColorScore[]
): number {
  const [winner, runnerUp] = aggregatedScores;

  if (!winner) {
    return 0;
  }

  if (winner.score <= 0) {
    return 0;
  }
  const separation = runnerUp
    ? Math.max(0, Math.min(1, (winner.score - runnerUp.score) / winner.score))
    : 1;
  const absoluteScore = Math.min(1, winner.score / HIGH_ABSOLUTE_SCORE);
  const sourceDiversity = Math.min(1, winner.independentRecentSourceCount / 3);
  const conflictPenalty = detectConflict(aggregatedScores) ? 0.5 : 1;
  const confidence =
    (separation * 0.4 + absoluteScore * 0.4 + sourceDiversity * 0.2) *
    conflictPenalty;

  return roundTo(Math.max(0, Math.min(1, confidence)), 4);
}

function countIndependentRecentSources(
  reports: ScoredFlagReport[],
  now: Date
): number {
  const recentSourceKeys = new Set<string>();

  for (const report of reports) {
    if (!isRecent(report.reportedAt, now)) {
      continue;
    }

    recentSourceKeys.add(report.sourceId ?? report.id ?? report.sourceType);
  }

  return recentSourceKeys.size;
}

export function isRecent(reportTime: Date, now: Date): boolean {
  const age = now.getTime() - reportTime.getTime();
  return age >= 0 && age <= RECENT_REPORT_WINDOW_MINUTES * 60_000;
}

export function roundTo(value: number, decimalPlaces: number): number {
  const multiplier = 10 ** decimalPlaces;
  return Math.round(value * multiplier) / multiplier;
}

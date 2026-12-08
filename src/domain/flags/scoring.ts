import {
  getDistanceWeight,
  getEvidenceWeight,
  getSourceWeight,
  getTimeWeight
} from "./weights";
import type {
  AggregatedColorScore,
  FlagColor,
  FlagReportInput,
  ScoredFlagReport
} from "./types";

export const RECENT_REPORT_WINDOW_MINUTES = 30;
export const CONFLICT_RELATIVE_DIFFERENCE_THRESHOLD = 0.2;
export const MIN_RELEVANT_CONFLICT_SCORE = 0.5;
export const HIGH_ABSOLUTE_SCORE = 3;
export const UNCONFIRMED_CONFIDENCE_CAP = 0.49;
export const VERIFIED_SOURCE_TYPES = new Set([
  "admin", "lifeguard", "concessionaire", "municipality"
]);
const CONFIRMING_SOURCE_TYPES = new Set([
  "normal_user", "trusted_user", ...VERIFIED_SOURCE_TYPES
]);

export function selectLatestReports(reports: FlagReportInput[], now: Date): FlagReportInput[] {
  const latest = new Map<string, FlagReportInput>();
  for (const report of reports) {
    const time = report.reportedAt.getTime();
    if (!Number.isFinite(time) || time > now.getTime()) continue;
    const key = report.sourceId?.trim() || "unidentified";
    const current = latest.get(key);
    if (!current || time > current.reportedAt.getTime() ||
      (time === current.reportedAt.getTime() &&
        ((report.id ?? "") > (current.id ?? "") ||
          ((report.id ?? "") === (current.id ?? "") && report.color > current.color)))) {
      latest.set(key, report);
    }
  }
  return [...latest.values()];
}

export function canConfirmReport(report: FlagReportInput, now: Date) {
  return Boolean(report.sourceId?.trim()) &&
    report.confirmationEligible !== false &&
    CONFIRMING_SOURCE_TYPES.has(report.sourceType) &&
    isRecent(report.reportedAt, now) &&
    (report.reportConfidence ?? 1) > 0;
}

export function hasConfirmationQuorum(score: AggregatedColorScore, now: Date) {
  const confirming = score.reports.filter((report) => canConfirmReport(report, now));
  return confirming.some((report) => VERIFIED_SOURCE_TYPES.has(report.sourceType)) ||
    new Set(confirming.map((report) => report.sourceId)).size >= 2;
}

export function calculateReportScore(
  report: FlagReportInput,
  now: Date
): ScoredFlagReport {
  const evidence = report.evidence ?? "none";
  const inputConfidence = report.reportConfidence ?? 1;
  const reportConfidence = Number.isFinite(inputConfidence)
    ? Math.max(0, Math.min(1, inputConfidence)) : 0;
  const sourceWeight = getSourceWeight(report.sourceType);
  const timeWeight = report.reportedAt <= now ? getTimeWeight(report.reportedAt, now) : 0;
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

  for (const report of selectLatestReports(reports, now)) {
    if (report.color === "unknown") continue;
    const scoredReport = calculateReportScore(report, now);
    if (!Number.isFinite(scoredReport.score) || scoredReport.score <= 0) continue;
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
    .sort((a, b) => b.score - a.score || a.color.localeCompare(b.color));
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
  aggregatedScores: AggregatedColorScore[],
  now: Date,
  color?: FlagColor
): number {
  const winner = color
    ? aggregatedScores.find((score) => score.color === color)
    : aggregatedScores[0];
  const runnerUp = aggregatedScores.find((score) => score.color !== winner?.color);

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

  const cap = !hasConfirmationQuorum(winner, now) ? UNCONFIRMED_CONFIDENCE_CAP : 1;
  return roundTo(Math.max(0, Math.min(cap, confidence)), 4);
}

function countIndependentRecentSources(
  reports: ScoredFlagReport[],
  now: Date
): number {
  const recentSourceKeys = new Set<string>();

  for (const report of reports) {
    if (!report.sourceId?.trim() || report.score <= 0 || !isRecent(report.reportedAt, now)) {
      continue;
    }

    recentSourceKeys.add(report.sourceId);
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

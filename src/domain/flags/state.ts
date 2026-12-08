import {
  aggregateScoresByColor,
  calculateConfidenceScore,
  canConfirmReport,
  detectConflict,
  hasConfirmationQuorum,
  selectLatestReports,
  VERIFIED_SOURCE_TYPES
} from "./scoring";
import type {
  AggregatedColorScore,
  CalculatedFlagState,
  CalculateFlagStateOptions,
  FlagColor,
  FlagReportInput
} from "./types";

const LOW_CONFIDENCE_SCORE_THRESHOLD = 0.55;
const HYSTERESIS_REPLACEMENT_RATIO = 1.3;
export const FLAG_FRESHNESS_MINUTES = 120;
export const FLAG_CALCULATION_VERSION = "trust-v2";

export function calculateFlagState(
  reports: FlagReportInput[],
  options: CalculateFlagStateOptions = {}
): CalculatedFlagState {
  const now = options.now ?? new Date();
  const explanation: string[] = [];

  if (options.manualOverride) {
    return createState({
      color: options.manualOverride.color,
      status: "manually_overridden",
      confidenceStatus: "high",
      confidenceScore: 1,
      score: Number.POSITIVE_INFINITY,
      calculatedAt: now,
      aggregatedScores: aggregateScoresByColor(reports, now),
      explanation: [
        "Estado definido por override manual.",
        ...(options.manualOverride.reason ? [options.manualOverride.reason] : [])
      ]
    });
  }

  const validReports = selectLatestReports(reports, now).filter(
    (report) => report.color !== "unknown" && (report.reportConfidence ?? 1) > 0
  );

  if (validReports.length === 0) {
    return createState({
      color: "unknown",
      status: "no_data",
      confidenceStatus: "no_data",
      confidenceScore: 0,
      score: 0,
      calculatedAt: now,
      aggregatedScores: [],
      explanation: ["Sem reports válidos para calcular a bandeira atual."]
    });
  }

  const freshReports = validReports.filter((report) => isWithinStaleWindow(report.reportedAt, now));
  const aggregatedScores = aggregateScoresByColor(
    freshReports.length ? freshReports : validReports,
    now
  );
  const [winner, runnerUp] = aggregatedScores;

  if (!winner) {
    return createState({
      color: "unknown",
      status: "no_data",
      confidenceStatus: "no_data",
      confidenceScore: 0,
      score: 0,
      calculatedAt: now,
      aggregatedScores,
      explanation: ["Sem scores agregados após filtrar reports válidos."]
    });
  }

  if (!freshReports.length) {
    return createState({
      color: winner.color,
      status: "stale",
      confidenceStatus: "stale",
      confidenceScore: 0,
      score: winner.score,
      calculatedAt: now,
      aggregatedScores,
      winningScore: winner,
      runnerUpScore: runnerUp,
      explanation: ["Todos os reports têm mais de 120 minutos."]
    });
  }

  const confidenceScore = calculateConfidenceScore(aggregatedScores, now);
  const heldColor = shouldHoldPreviousConfirmedState(
    winner, aggregatedScores, options, now
  ) ? options.previousState?.color : undefined;

  if (detectConflict(aggregatedScores)) {
    return createState({
      color: heldColor ?? winner.color,
      status: "conflict",
      confidenceStatus: "conflict",
      confidenceScore: calculateConfidenceScore(aggregatedScores, now, heldColor ?? winner.color),
      score: aggregatedScores.find((score) => score.color === heldColor)?.score ?? winner.score,
      calculatedAt: now,
      aggregatedScores,
      winningScore: winner,
      runnerUpScore: runnerUp,
      explanation: [
        "As duas cores principais têm scores próximos dentro do limiar inicial de 20%."
      ]
    });
  }

  if (heldColor) {
    const previousColor = heldColor;
    const previousScore =
      aggregatedScores.find((score) => score.color === previousColor)?.score ??
      options.previousState?.score ??
      0;

    return createState({
      color: previousColor,
      status: "candidate",
      confidenceStatus: "confirming",
      confidenceScore: calculateConfidenceScore(aggregatedScores, now, previousColor),
      score: previousScore,
      calculatedAt: now,
      aggregatedScores,
      winningScore: winner,
      runnerUpScore: runnerUp,
      explanation: [
        "A nova cor precisa de confirmação suficiente antes de substituir a última cor confirmada."
      ]
    });
  }

  if (!hasConfirmationQuorum(winner, now) || confidenceScore < LOW_CONFIDENCE_SCORE_THRESHOLD) {
    return createState({
      color: winner.color,
      status: "low_confidence",
      confidenceStatus: "low",
      confidenceScore,
      score: winner.score,
      calculatedAt: now,
      aggregatedScores,
      winningScore: winner,
      runnerUpScore: runnerUp,
      explanation: [
        !hasConfirmationQuorum(winner, now)
          ? "É necessária uma fonte verificada recente ou duas contas distintas com observações recentes."
          : "As fontes e a pontuação disponíveis ainda não dão confiança suficiente."
      ]
    });
  }

  explanation.push("A cor vencedora tem score e confiança suficientes.");

  return createState({
    color: winner.color,
    status: "confirmed",
    confidenceStatus: confidenceScore >= 0.75 ? "high" : "medium",
    confidenceScore,
    score: winner.score,
    calculatedAt: now,
    aggregatedScores,
    winningScore: winner,
    runnerUpScore: runnerUp,
    explanation
  });
}

function shouldHoldPreviousConfirmedState(
  winner: AggregatedColorScore,
  scores: AggregatedColorScore[],
  options: CalculateFlagStateOptions,
  now: Date
): boolean {
  const previousState = options.previousState;

  if (
    !previousState ||
    (previousState.status !== "confirmed" && previousState.status !== "candidate") ||
    previousState.color === winner.color
  ) {
    return false;
  }

  const previousColorScore =
    scores.find((score) => score.color === previousState.color)?.score ??
    previousState.score ??
    0;
  if (!hasConfirmationQuorum(winner, now) ||
    calculateConfidenceScore(scores, now) < LOW_CONFIDENCE_SCORE_THRESHOLD) return true;
  const verifiedSourceSupportsWinner = winner.reports.some((report) =>
    VERIFIED_SOURCE_TYPES.has(report.sourceType) &&
    canConfirmReport(report, now) &&
    report.score > 0
  );
  const hasIndependentRecentReports =
    countIndependentRecentReportsForColor(winner.reports, winner.color, now) >= 2;
  const beatsPreviousByRatio =
    previousColorScore > 0 &&
    winner.score >= previousColorScore * HYSTERESIS_REPLACEMENT_RATIO;

  return !(
    beatsPreviousByRatio ||
    verifiedSourceSupportsWinner ||
    hasIndependentRecentReports
  );
}

function countIndependentRecentReportsForColor(
  reports: FlagReportInput[],
  color: FlagColor,
  now: Date
): number {
  const sourceKeys = new Set<string>();

  for (const report of reports) {
    if (report.color !== color || !canConfirmReport(report, now)) {
      continue;
    }

    if (report.sourceId) sourceKeys.add(report.sourceId);
  }

  return sourceKeys.size;
}

function isWithinStaleWindow(reportTime: Date, now: Date): boolean {
  return now.getTime() - reportTime.getTime() <= FLAG_FRESHNESS_MINUTES * 60_000;
}

function createState(state: CalculatedFlagState): CalculatedFlagState {
  return state;
}

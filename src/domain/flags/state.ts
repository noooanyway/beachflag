import {
  aggregateScoresByColor,
  calculateConfidenceScore,
  detectConflict,
  isRecent
} from "./scoring";
import type {
  AggregatedColorScore,
  CalculatedFlagState,
  CalculateFlagStateOptions,
  FlagColor,
  FlagReportInput,
  SourceType
} from "./types";

const LOW_CONFIDENCE_SCORE_THRESHOLD = 0.55;
const HYSTERESIS_REPLACEMENT_RATIO = 1.3;
const VERIFIED_SOURCE_TYPES = new Set<SourceType>([
  "admin",
  "lifeguard",
  "concessionaire",
  "municipality"
]);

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

  const validReports = reports.filter((report) => report.color !== "unknown");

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

  const aggregatedScores = aggregateScoresByColor(validReports, now);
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

  if (validReports.every((report) => !isWithinStaleWindow(report.reportedAt, now))) {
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

  const confidenceScore = calculateConfidenceScore(aggregatedScores);

  if (detectConflict(aggregatedScores)) {
    return createState({
      color: winner.color,
      status: "conflict",
      confidenceStatus: "conflict",
      confidenceScore,
      score: winner.score,
      calculatedAt: now,
      aggregatedScores,
      winningScore: winner,
      runnerUpScore: runnerUp,
      explanation: [
        "As duas cores principais têm scores próximos dentro do limiar inicial de 20%."
      ]
    });
  }

  if (shouldHoldPreviousConfirmedState(winner, validReports, options, now)) {
    const previousColor = options.previousState?.color ?? "unknown";
    const previousScore =
      aggregatedScores.find((score) => score.color === previousColor)?.score ??
      options.previousState?.score ??
      0;

    return createState({
      color: previousColor,
      status: "candidate",
      confidenceStatus: "confirming",
      confidenceScore,
      score: previousScore,
      calculatedAt: now,
      aggregatedScores,
      winningScore: winner,
      runnerUpScore: runnerUp,
      explanation: [
        "A cor candidata ainda não ultrapassou as regras de histerese face ao estado confirmado anterior."
      ]
    });
  }

  if (confidenceScore < LOW_CONFIDENCE_SCORE_THRESHOLD) {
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
        "Existe uma cor vencedora, mas a confiança calculada ainda é baixa."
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
  reports: FlagReportInput[],
  options: CalculateFlagStateOptions,
  now: Date
): boolean {
  const previousState = options.previousState;

  if (
    !previousState ||
    previousState.status !== "confirmed" ||
    previousState.color === winner.color
  ) {
    return false;
  }

  const previousColorScore =
    options.previousState?.score ??
    0;
  const verifiedSourceSupportsWinner = winner.reports.some((report) =>
    VERIFIED_SOURCE_TYPES.has(report.sourceType)
  );
  const hasIndependentRecentReports =
    countIndependentRecentReportsForColor(reports, winner.color, now) >= 2;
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
    if (report.color !== color || !isRecent(report.reportedAt, now)) {
      continue;
    }

    sourceKeys.add(report.sourceId ?? report.id ?? report.sourceType);
  }

  return sourceKeys.size;
}

function isWithinStaleWindow(reportTime: Date, now: Date): boolean {
  return now.getTime() - reportTime.getTime() <= 120 * 60_000;
}

function createState(state: CalculatedFlagState): CalculatedFlagState {
  return state;
}

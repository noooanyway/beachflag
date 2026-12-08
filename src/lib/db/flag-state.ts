import type { FlagState, Prisma } from "@prisma/client";
import { calculateFlagState, selectLatestReports } from "@/domain/flags";
import { FLAG_CALCULATION_VERSION, FLAG_FRESHNESS_MINUTES } from "@/domain/flags/state";
import { notFound } from "@/lib/api/errors";
import {
  mapCalculatedStateToPrisma,
  mapPrismaReportToFlagReportInput,
  serializePersistedState
} from "./flag-mappers";
import { prisma } from "./prisma";
import { rewardVerifiedConsensus } from "./consensus-reputation";

const REPORT_LOOKBACK_MINUTES = 24 * 60;
const SCORE_BOUNDARIES = [10, 30, 60, FLAG_FRESHNESS_MINUTES, REPORT_LOOKBACK_MINUTES];
export const LEGACY_OVERRIDE_MINUTES = 120;

export async function refreshExpiredBeachStates() {
  const beaches = await prisma.beach.findMany({
    where: { OR: [
      { flagState: null }, { flagState: { status: { not: "no_data" } } },
      { flagState: { validUntil: { lte: new Date() } } }
    ] }, include: { flagState: true }
  });
  for (let offset = 0; offset < beaches.length; offset += 4) {
    await Promise.all(beaches.slice(offset, offset + 4).map((beach) => getOrCalculateBeachState(beach.id, beach.flagState)));
  }
}

function isCurrent(state: FlagState | null, now: Date): state is FlagState {
  return state !== null && state.confidenceScore !== null &&
    (usesCurrentRules(state) || (state.status === "no_data" && state.currentReportCount === 0)) &&
    (!state.validUntil || state.validUntil > now);
}

function usesCurrentRules(state: FlagState) {
  const explanation = state.explanation;
  return explanation !== null && typeof explanation === "object" &&
    !Array.isArray(explanation) &&
    explanation.calculationVersion === FLAG_CALCULATION_VERSION;
}

export async function getOrCalculateBeachState(
  beachId: string,
  knownState?: FlagState | null
) {
  const state = knownState === undefined
    ? await prisma.flagState.findUnique({ where: { beachId } })
    : knownState;
  if (isCurrent(state, new Date())) {
    return serializePersistedState(state);
  }

  return withBeachStateLock(beachId, async (tx) => {
    const existingState = await tx.flagState.findUnique({ where: { beachId } });
    const now = new Date();
    if (isCurrent(existingState, now)) {
      return serializePersistedState(existingState);
    }
    return (await calculateAndPersistBeachState(tx, beachId, now)).state;
  });
}

export function withBeachStateLock<T>(
  beachId: string,
  operation: (tx: Prisma.TransactionClient) => Promise<T>
) {
  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM "Beach" WHERE id = ${beachId} FOR NO KEY UPDATE
    `;
    if (!rows.length) {
      notFound("Praia não encontrada.");
    }
    return operation(tx);
  });
}

export function recalculateBeachState(beachId: string, options: { now?: Date } = {}) {
  return withBeachStateLock(beachId, (tx) =>
    calculateAndPersistBeachState(tx, beachId, options.now ?? new Date(), { rewardConsensus: true })
  );
}

export async function calculateAndPersistBeachState(
  tx: Prisma.TransactionClient,
  beachId: string,
  now: Date,
  options: { rewardConsensus?: boolean } = {}
) {
  const existingState = await tx.flagState.findUnique({ where: { beachId } });
  const acceptedReport = {
    beachId,
    rejectedAt: null
  };
  const reports = await tx.flagReport.findMany({
    where: {
      ...acceptedReport,
      reportedAt: { gte: new Date(now.getTime() - REPORT_LOOKBACK_MINUTES * 60_000), lte: now }
    },
    include: { source: true, photoEvidence: true, user: true },
    orderBy: [{ reportedAt: "desc" }, { id: "desc" }]
  });
  const latest = reports.find((report) => report.flagColor !== "unknown") ?? await tx.flagReport.findFirst({
    where: { ...acceptedReport, flagColor: { not: "unknown" }, reportedAt: { lte: now } },
    orderBy: [{ reportedAt: "desc" }, { id: "desc" }],
    select: { flagColor: true, reportedAt: true }
  });
  const override = await tx.adminOverride.findFirst({
    where: {
      beachId,
      isActive: true,
      startsAt: { lte: now },
      OR: [
        { endsAt: { gt: now } },
        { endsAt: null, startsAt: { gt: new Date(now.getTime() - LEGACY_OVERRIDE_MINUTES * 60_000) } }
      ]
    },
    orderBy: { createdAt: "desc" }
  });

  const domainReports = selectLatestReports(reports.map(mapPrismaReportToFlagReportInput), now);
  const confirmedColor = existingState && usesCurrentRules(existingState)
    ? existingState.lastConfirmedColor : null;
  const confirmedColorStillRecent = confirmedColor && domainReports.some(
    (report) => report.color === confirmedColor && (report.reportConfidence ?? 1) > 0 &&
      now.getTime() - report.reportedAt.getTime() <= FLAG_FRESHNESS_MINUTES * 60_000
  );
  const calculatedState = calculateFlagState(domainReports, {
    now,
    previousState: confirmedColorStillRecent ? { color: confirmedColor, status: "confirmed" } : undefined,
    manualOverride: override ? { color: override.flagColor, reason: override.reason } : undefined
  });
  if (calculatedState.status === "no_data" && latest &&
    now.getTime() - latest.reportedAt.getTime() > FLAG_FRESHNESS_MINUTES * 60_000) {
    calculatedState.status = "stale";
    calculatedState.confidenceStatus = "stale";
    calculatedState.color = latest.flagColor;
    calculatedState.explanation = ["Sem observações recentes."];
  }

  const validUntil = override
    ? override.endsAt ?? new Date(override.startsAt.getTime() + LEGACY_OVERRIDE_MINUTES * 60_000)
    : nextScoreChange(domainReports, now);
  const reportCount = calculatedState.aggregatedScores.reduce((count, score) => count + score.reports.length, 0);
  const stateData = {
    ...mapCalculatedStateToPrisma(calculatedState, reportCount, existingState),
    validUntil,
    observedAt: override?.startsAt ?? calculatedState.aggregatedScores
      .find((score) => score.color === calculatedState.color)?.reports
      .reduce<Date | null>((latestDate, report) =>
        !latestDate || report.reportedAt > latestDate ? report.reportedAt : latestDate, null) ?? null,
    lastObservedColor: latest?.flagColor ?? null,
    lastObservedAt: latest?.reportedAt ?? null,
    adminOverrideId: override?.id ?? null
  };
  if (!confirmedColorStillRecent && calculatedState.status !== "confirmed") {
    stateData.lastConfirmedColor = null;
  }

  const persistedState = await tx.flagState.upsert({
    where: { beachId },
    update: stateData,
    create: { beachId, ...stateData }
  });

  if (options.rewardConsensus) {
    await rewardVerifiedConsensus(tx, beachId, domainReports, calculatedState, confirmedColor, now);
  }

  return { calculatedState, persistedState, state: serializePersistedState(persistedState)! };
}

function nextScoreChange(reports: { reportedAt: Date }[], now: Date) {
  let next = Infinity;
  for (const report of reports) {
    for (const minutes of SCORE_BOUNDARIES) {
      const boundary = report.reportedAt.getTime() + minutes * 60_000 + 1;
      if (boundary > now.getTime()) {
        next = Math.min(next, boundary);
        break;
      }
    }
  }
  return Number.isFinite(next) ? new Date(next) : null;
}

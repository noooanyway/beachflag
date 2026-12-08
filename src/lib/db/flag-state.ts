import type { FlagState, Prisma } from "@prisma/client";
import { calculateFlagState } from "@/domain/flags";
import { FLAG_FRESHNESS_MINUTES } from "@/domain/flags/state";
import { notFound } from "@/lib/api/errors";
import {
  mapCalculatedStateToPrisma,
  mapPrismaReportToFlagReportInput,
  serializePersistedState
} from "./flag-mappers";
import { prisma } from "./prisma";

const REPORT_LOOKBACK_MINUTES = 24 * 60;
const SCORE_BOUNDARIES = [10, 30, 60, FLAG_FRESHNESS_MINUTES, REPORT_LOOKBACK_MINUTES];
export const LEGACY_OVERRIDE_MINUTES = 120;

function isCurrent(state: FlagState | null, now: Date): state is FlagState {
  return state !== null && state.confidenceScore !== null &&
    (!state.validUntil || state.validUntil > now);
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
    calculateAndPersistBeachState(tx, beachId, options.now ?? new Date())
  );
}

export async function calculateAndPersistBeachState(
  tx: Prisma.TransactionClient,
  beachId: string,
  now: Date
) {
  const existingState = await tx.flagState.findUnique({ where: { beachId } });
  const acceptedReport = {
    beachId,
    rejectedAt: null,
    flagColor: { not: "unknown" as const }
  };
  const reports = await tx.flagReport.findMany({
    where: {
      ...acceptedReport,
      reportedAt: { gte: new Date(now.getTime() - REPORT_LOOKBACK_MINUTES * 60_000), lte: now }
    },
    include: { source: true, photoEvidence: true, user: true },
    orderBy: [{ reportedAt: "desc" }, { id: "desc" }]
  });
  const latest = reports[0] ?? await tx.flagReport.findFirst({
    where: { ...acceptedReport, reportedAt: { lte: now } },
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

  const confirmedColor = existingState?.lastConfirmedColor;
  const confirmedColorStillRecent = confirmedColor && reports.some(
    (report) => report.flagColor === confirmedColor &&
      now.getTime() - report.reportedAt.getTime() <= FLAG_FRESHNESS_MINUTES * 60_000
  );
  const calculatedState = calculateFlagState(reports.map(mapPrismaReportToFlagReportInput), {
    now,
    previousState: confirmedColorStillRecent ? { color: confirmedColor, status: "confirmed" } : undefined,
    manualOverride: override ? { color: override.flagColor, reason: override.reason } : undefined
  });
  if (calculatedState.status === "no_data" && latest) {
    calculatedState.status = "stale";
    calculatedState.confidenceStatus = "stale";
    calculatedState.color = latest.flagColor;
    calculatedState.explanation = ["Sem observações recentes."];
  }

  const validUntil = override
    ? override.endsAt ?? new Date(override.startsAt.getTime() + LEGACY_OVERRIDE_MINUTES * 60_000)
    : nextScoreChange(reports, now);
  const stateData = {
    ...mapCalculatedStateToPrisma(calculatedState, reports.length, existingState),
    validUntil,
    observedAt: override?.startsAt ?? reports.find(
      (report) => report.flagColor === calculatedState.color
    )?.reportedAt ?? null,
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

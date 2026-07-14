import type { FlagColor, FlagStateStatus } from "@/domain/flags";
import { calculateFlagState } from "@/domain/flags";
import {
  mapCalculatedStateToPrisma,
  mapPrismaReportToFlagReportInput,
  serializeCalculatedState,
  serializePersistedState
} from "./flag-mappers";
import { prisma } from "./prisma";

const REPORT_LOOKBACK_HOURS = 24;

export async function getOrCalculateBeachState(beachId: string) {
  const persistedState = await prisma.flagState.findUnique({
    where: { beachId }
  });

  if (persistedState) {
    return serializePersistedState(persistedState);
  }

  const recalculated = await recalculateBeachState(beachId);

  return recalculated.state;
}

export async function recalculateBeachState(
  beachId: string,
  options: { now?: Date } = {}
) {
  const now = options.now ?? new Date();
  const existingState = await prisma.flagState.findUnique({
    where: { beachId }
  });
  const reports = await prisma.flagReport.findMany({
    where: {
      beachId,
      reportedAt: {
        gte: new Date(now.getTime() - REPORT_LOOKBACK_HOURS * 60 * 60_000)
      }
    },
    include: { source: true, photoEvidence: true, user: true },
    orderBy: { reportedAt: "desc" }
  });
  const activeOverride = await prisma.adminOverride.findFirst({
    where: {
      beachId,
      isActive: true,
      OR: [{ endsAt: null }, { endsAt: { gt: now } }]
    },
    orderBy: { createdAt: "desc" }
  });
  const domainReports = reports.map(mapPrismaReportToFlagReportInput);
  const calculatedState = calculateFlagState(domainReports, {
    now,
    previousState: existingState
      ? {
          color: existingState.flagColor as FlagColor,
          status: existingState.status as FlagStateStatus,
          score: existingState.score
        }
      : undefined,
    manualOverride: activeOverride
      ? {
          color: activeOverride.flagColor as FlagColor,
          reason: activeOverride.reason
        }
      : undefined
  });
  const stateData = mapCalculatedStateToPrisma(
    calculatedState,
    domainReports.length,
    existingState
  );
  const stateDataWithOverride = {
    ...stateData,
    adminOverrideId: activeOverride?.id ?? null
  };
  const persistedState = await prisma.flagState.upsert({
    where: { beachId },
    update: stateDataWithOverride,
    create: {
      beachId,
      ...stateDataWithOverride
    }
  });

  return {
    calculatedState,
    persistedState,
    state: serializeCalculatedState(
      calculatedState,
      domainReports.length,
      persistedState
    )
  };
}

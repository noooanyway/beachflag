import type { Prisma } from "@prisma/client";
import {
  applyReputationDelta,
  getReputationPoints,
  type ReputationEventType
} from "@/domain/reputation/reputation";
import { reputationAdjustmentSchema } from "@/domain/reputation/validation";
import type { AuthSession } from "@/lib/auth/session";
import { notFound } from "@/lib/api/errors";
import { mapPrismaSourceType } from "./flag-mappers";
import { prisma } from "./prisma";

export interface ReputationEventInput {
  userId: string;
  type: ReputationEventType;
  reason: string;
  points?: number;
  flagReportId?: string | null;
  beachId?: string | null;
  createdByUserId?: string | null;
  metadata?: Prisma.InputJsonValue;
  dedupKey?: string;
}

export function createReputationEvent(input: ReputationEventInput) {
  return prisma.$transaction((tx) => createReputationEventInTransaction(tx, input));
}

export async function createReputationEventInTransaction(tx: Prisma.TransactionClient, input: ReputationEventInput) {
  // Lock before reading, so concurrent adjustments cannot overwrite one another.
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${input.userId} FOR UPDATE`;
  const user = await tx.user.findUnique({
    where: { id: input.userId },
    select: { id: true, reputationScore: true }
  });

  if (!user) {
    notFound("Utilizador não encontrado.");
  }
  if (input.dedupKey) {
    const existing = await tx.reputationEvent.findUnique({ where: { dedupKey: input.dedupKey } });
    if (existing) return existing;
  }

  const points = input.type === "moderator_adjustment"
    ? getReputationPoints(input.type, input.points)
    : input.points ?? getReputationPoints(input.type);
  const nextScore = applyReputationDelta(user.reputationScore, points);

  const event = await tx.reputationEvent.create({
    data: {
      userId: input.userId,
      dedupKey: input.dedupKey,
      flagReportId: input.flagReportId ?? null,
      beachId: input.beachId ?? null,
      type: input.type,
      points,
      reason: input.reason,
      createdByUserId: input.createdByUserId ?? null,
      metadata: input.metadata
    }
  });
  await tx.user.update({
    where: { id: input.userId },
    data: {
      reputationScore: nextScore,
      isTrusted: nextScore >= 50 ? true : undefined
    }
  });

  return event;
}

export async function createManualReputationAdjustment(
  userId: string,
  input: unknown,
  actorSession: AuthSession
) {
  const data = reputationAdjustmentSchema.parse(input);
  return prisma.$transaction(async (tx) => {
    const event = await createReputationEventInTransaction(tx, {
      userId,
      type: "moderator_adjustment",
      points: data.points,
      reason: data.reason,
      createdByUserId: actorSession.user.id
    });

    await tx.moderationEvent.create({
      data: {
        actorUserId: actorSession.user.id,
        action: "reputation_adjusted",
        notes: `Ajuste manual de reputação: ${data.reason}`,
        metadata: {
          targetUserId: userId,
          reputationEventId: event.id,
          points: data.points
        }
      }
    });

    return event;
  });
}

export async function listUserReputationEvents(userId: string, limit = 100) {
  const events = await prisma.reputationEvent.findMany({
    where: { userId },
    include: { beach: true, flagReport: true, createdByUser: true },
    orderBy: { createdAt: "desc" },
    take: Math.min(Math.max(limit, 1), 200)
  });

  return events.map((event) => ({
    id: event.id,
    type: event.type,
    points: event.points,
    reason: event.reason,
    createdAt: event.createdAt,
    beachName: event.beach?.name ?? null,
    flagReportId: event.flagReportId,
    createdByName: event.createdByUser?.displayName ?? null
  }));
}

export async function listUserReportHistory(userId: string, limit = 100) {
  const reports = await prisma.flagReport.findMany({
    where: { userId },
    include: {
      beach: true,
      source: true,
      photoEvidence: true,
      reputationEvents: true
    },
    orderBy: { reportedAt: "desc" },
    take: Math.min(Math.max(limit, 1), 200)
  });

  return reports.map((report) => ({
    id: report.id,
    beachId: report.beachId,
    beachName: report.beach.name,
    beachSlug: report.beach.slug,
    color: report.flagColor,
    sourceType: mapPrismaSourceType(report.source.type, report.metadata),
    reportedAt: report.reportedAt,
    evidenceStatus: report.evidenceStatus,
    distanceMeters: report.distanceMeters,
    hasPhoto: Boolean(report.photoEvidence),
    photoValidationStatus: report.photoEvidence?.validationStatus ?? null,
    reputationPoints: report.reputationEvents.reduce(
      (sum, event) => sum + event.points,
      0
    )
  }));
}

export async function getUserContributionSummary(userId: string) {
  const [totalReports, recentReports, reputationEvents] = await Promise.all([
    prisma.flagReport.count({ where: { userId } }),
    listUserReportHistory(userId, 5),
    listUserReputationEvents(userId, 5)
  ]);

  return {
    totalReports,
    recentReports,
    reputationEvents
  };
}

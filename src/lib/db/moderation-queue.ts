import type { Prisma } from "@prisma/client";
import { rejectFlagReportSchema } from "@/domain/admin/validation";
import {
  buildModerationDedupKey,
  mapStateStatusToModerationSignal,
  shouldFlagSuspiciousReport,
  type ModerationPriority,
  type ModerationQueueType
} from "@/domain/reputation/moderation";
import {
  createModerationQueueItemSchema,
  moderationFilterSchema,
  updateModerationQueueItemSchema
} from "@/domain/reputation/validation";
import type { AuthSession } from "@/lib/auth/session";
import { notFound } from "@/lib/api/errors";
import {
  calculateAndPersistBeachState,
  getOrCalculateBeachState,
  withBeachStateLock
} from "./flag-state";
import { prisma } from "./prisma";
import { createReputationEventInTransaction } from "./reputation";
import { mapInBatches } from "./batches";

export async function rejectFlagReport(id: string, input: unknown, actorUserId: string) {
  const { reason } = rejectFlagReportSchema.parse(input);
  const report = await prisma.flagReport.findUnique({
    where: { id },
    select: { beachId: true, userId: true }
  });
  if (!report) {
    notFound("Observação não encontrada.");
  }
  const { beachId } = report;

  return withBeachStateLock(beachId, async (tx) => {
    const now = new Date();
    const rejected = await tx.flagReport.updateMany({
      where: { id, rejectedAt: null },
      data: { rejectedAt: now, moderatedAt: now }
    });
    if (rejected.count) {
      if (report.userId) {
        await createReputationEventInTransaction(tx, {
          userId: report.userId, type: "report_rejected", reason,
          flagReportId: id, beachId, createdByUserId: actorUserId
        });
      }
      await tx.moderationEvent.create({
        data: { beachId, reportId: id, actorUserId, action: "report_rejected", notes: reason }
      });
      await tx.moderationQueueItem.updateMany({
        where: { flagReportId: id, type: "suspicious_report", status: { in: ["open", "in_review"] } },
        data: {
          status: "resolved",
          resolvedByUserId: actorUserId,
          resolvedAt: now,
          resolutionNote: reason
        }
      });
    }
    const { state } = await calculateAndPersistBeachState(tx, beachId, now);
    return { state };
  });
}

export async function listModerationQueue(input: unknown = {}) {
  const filters = moderationFilterSchema.parse(input);
  const items = await prisma.moderationQueueItem.findMany({
    where: {
      type: filters.type,
      status: filters.status,
      priority: filters.priority
    },
    include: {
      beach: true,
      user: true,
      flagReport: true,
      photoEvidence: true,
      assignedToUser: true
    },
    orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
    take: filters.limit
  });

  return items.map(serializeModerationQueueItem);
}

export async function createModerationQueueItem(input: unknown) {
  const data = createModerationQueueItemSchema.parse(input);

  return createOrUpdateOpenModerationItem({
    type: data.type,
    beachId: data.beachId,
    userId: data.userId,
    flagReportId: data.flagReportId,
    photoEvidenceId: data.photoEvidenceId,
    priority: data.priority,
    reason: data.reason,
    metadata: data.metadata as Prisma.InputJsonValue | undefined
  });
}

export async function updateModerationQueueItem(
  id: string,
  input: unknown,
  actorSession: AuthSession
) {
  const data = updateModerationQueueItemSchema.parse(input);
  const current = await prisma.moderationQueueItem.findUnique({ where: { id } });

  if (!current) {
    notFound("Item de moderação não encontrado.");
  }

  const resolved =
    data.status === "resolved" || data.status === "dismissed"
      ? {
          resolvedByUserId: actorSession.user.id,
          resolvedAt: new Date()
        }
      : {};
  const updated = await prisma.moderationQueueItem.update({
    where: { id },
    data: {
      status: data.status,
      priority: data.priority,
      assignedToUserId: data.assignedToUserId,
      resolutionNote: data.resolutionNote,
      ...resolved
    },
    include: {
      beach: true,
      user: true,
      flagReport: true,
      photoEvidence: true,
      assignedToUser: true
    }
  });

  await prisma.moderationEvent.create({
    data: {
      beachId: updated.beachId,
      reportId: updated.flagReportId,
      actorUserId: actorSession.user.id,
      action: "report_reviewed",
      notes: data.resolutionNote ?? `Item de moderação atualizado para ${updated.status}.`,
      metadata: { moderationQueueItemId: updated.id, status: updated.status }
    }
  });

  return serializeModerationQueueItem(updated);
}

export async function generateModerationQueue() {
  const [beaches, pendingPhotos, suspiciousReports] = await Promise.all([
    prisma.beach.findMany({
      include: { flagState: true },
      orderBy: { name: "asc" }
    }),
    prisma.photoEvidence.findMany({
      where: {
        validationStatus: "pending",
        createdAt: { lt: new Date(Date.now() - 2 * 60 * 60_000) }
      },
      take: 50
    }),
    prisma.flagReport.findMany({
      where: {
        rejectedAt: null,
        OR: [
          { distanceMeters: { gt: 2_000 } },
          { user: { reputationScore: { lt: 0 } } }
        ]
      },
      include: { user: true },
      orderBy: { reportedAt: "desc" },
      take: 50
    })
  ]);
  const createdOrUpdated = [];

  for (const beach of beaches) {
    const state = await getOrCalculateBeachState(beach.id, beach.flagState);
    const signal = mapStateStatusToModerationSignal(state?.status);

    if (!signal) {
      continue;
    }

    createdOrUpdated.push(
      await createOrUpdateOpenModerationItem({
        type: signal.type,
        beachId: beach.id,
        priority: signal.priority,
        reason: signal.reason,
        metadata: { source: "state_status", status: state?.status }
      })
    );
  }

  for (const photo of pendingPhotos) {
    createdOrUpdated.push(
      await createOrUpdateOpenModerationItem({
        type: "photo_review",
        beachId: photo.beachId,
        flagReportId: photo.flagReportId,
        photoEvidenceId: photo.id,
        priority: "medium",
        reason: "Foto pendente de validação há mais de 2 horas.",
        metadata: { validationStatus: photo.validationStatus }
      })
    );
  }

  for (const report of suspiciousReports) {
    if (
      !shouldFlagSuspiciousReport({
        userReputationScore: report.user?.reputationScore,
        distanceMeters: report.distanceMeters
      })
    ) {
      continue;
    }

    createdOrUpdated.push(
      await createOrUpdateOpenModerationItem({
        type: "suspicious_report",
        beachId: report.beachId,
        userId: report.userId ?? undefined,
        flagReportId: report.id,
        priority: report.user && report.user.reputationScore < 0 ? "high" : "medium",
        reason:
          report.user && report.user.reputationScore < 0
            ? "Report de utilizador com reputação negativa."
            : "Report submetido longe da praia.",
        metadata: {
          distanceMeters: report.distanceMeters,
          reputationScore: report.user?.reputationScore
        }
      })
    );
  }

  return { count: createdOrUpdated.length, items: createdOrUpdated };
}

export async function listAdminConflicts() {
  const beaches = await prisma.beach.findMany({
    include: {
      flagState: true,
      reports: {
        where: { rejectedAt: null },
        include: { source: true, user: true },
        orderBy: { reportedAt: "desc" },
        take: 10
      }
    },
    orderBy: { name: "asc" }
  });

  const results = await mapInBatches(beaches, async (beach) => {
    const state = await getOrCalculateBeachState(beach.id, beach.flagState);
    const status = state?.status ?? "no_data";
    if (status === "confirmed" || status === "manually_overridden") {
      return null;
    }
    const signal = mapStateStatusToModerationSignal(status);

    return {
      id: beach.id,
      slug: beach.slug,
      name: beach.name,
      municipality: beach.municipality,
      status,
      color: state?.currentColor ?? "unknown",
      calculatedAt: state?.observedAt ?? null,
      reason: signal?.reason ?? "Praia sem estado calculado.",
      priority: signal?.priority ?? "medium",
      scoresByColor: state?.scoresByColor ?? [],
      reports: beach.reports.map((report) => ({
        id: report.id,
        color: report.flagColor,
        sourceType: report.source.type,
        reportedAt: report.reportedAt,
        userName: report.user?.displayName ?? null
      }))
    };
  });
  return results.filter((result) => result !== null);
}

async function createOrUpdateOpenModerationItem(input: {
  type: ModerationQueueType;
  beachId?: string;
  userId?: string;
  flagReportId?: string;
  photoEvidenceId?: string;
  priority: ModerationPriority;
  reason: string;
  metadata?: Prisma.InputJsonValue;
}) {
  const existing = await prisma.moderationQueueItem.findFirst({
    where: {
      type: input.type,
      status: { in: ["open", "in_review"] },
      beachId: input.beachId ?? null,
      userId: input.userId ?? null,
      flagReportId: input.flagReportId ?? null,
      photoEvidenceId: input.photoEvidenceId ?? null
    }
  });
  const dedupKey = buildModerationDedupKey(input);

  const item = existing
    ? await prisma.moderationQueueItem.update({
        where: { id: existing.id },
        data: {
          priority: input.priority,
          reason: input.reason,
          metadata: mergeModerationMetadata(input.metadata, dedupKey)
        },
        include: {
          beach: true,
          user: true,
          flagReport: true,
          photoEvidence: true,
          assignedToUser: true
        }
      })
    : await prisma.moderationQueueItem.create({
        data: {
          type: input.type,
          beachId: input.beachId,
          userId: input.userId,
          flagReportId: input.flagReportId,
          photoEvidenceId: input.photoEvidenceId,
          priority: input.priority,
          reason: input.reason,
          metadata: mergeModerationMetadata(input.metadata, dedupKey)
        },
        include: {
          beach: true,
          user: true,
          flagReport: true,
          photoEvidence: true,
          assignedToUser: true
        }
      });

  return serializeModerationQueueItem(item);
}

function serializeModerationQueueItem(item: {
  id: string;
  type: string;
  status: string;
  priority: string;
  reason: string;
  beachId: string | null;
  userId: string | null;
  flagReportId: string | null;
  photoEvidenceId: string | null;
  assignedToUserId: string | null;
  resolvedByUserId: string | null;
  resolutionNote: string | null;
  createdAt: Date;
  updatedAt: Date;
  resolvedAt: Date | null;
  beach?: { name: string; slug: string } | null;
  user?: { displayName: string | null; email: string | null } | null;
  assignedToUser?: { displayName: string | null; email: string | null } | null;
}) {
  return {
    id: item.id,
    type: item.type,
    status: item.status,
    priority: item.priority,
    reason: item.reason,
    beachId: item.beachId,
    beachName: item.beach?.name ?? null,
    beachSlug: item.beach?.slug ?? null,
    userId: item.userId,
    userName: item.user?.displayName ?? item.user?.email ?? null,
    flagReportId: item.flagReportId,
    photoEvidenceId: item.photoEvidenceId,
    assignedToUserId: item.assignedToUserId,
    assignedToName:
      item.assignedToUser?.displayName ?? item.assignedToUser?.email ?? null,
    resolvedByUserId: item.resolvedByUserId,
    resolutionNote: item.resolutionNote,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    resolvedAt: item.resolvedAt
  };
}

function mergeModerationMetadata(
  metadata: Prisma.InputJsonValue | undefined,
  dedupKey: string
) {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return { dedupKey };
  }

  return { ...metadata, dedupKey };
}

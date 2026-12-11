import type { Prisma } from "@prisma/client";
import {
  adminReportsFilterSchema,
  createAdminBeachSchema,
  createAdminOverrideSchema,
  updateAdminBeachSchema
} from "@/domain/admin/validation";
import { mapStateStatusToModerationSignal } from "@/domain/reputation/moderation";
import { notFound } from "@/lib/api/errors";
import { slugify } from "@/lib/slug";
import { formatStateBreakdownReason } from "@/lib/admin/breakdown";
import { serializePublicState } from "@/lib/ui/serialization";
import {
  mapPrismaSourceType,
  serializePersistedState
} from "./flag-mappers";
import {
  calculateAndPersistBeachState,
  getOrCalculateBeachState,
  LEGACY_OVERRIDE_MINUTES,
  recalculateBeachState,
  refreshExpiredBeachStates,
  withBeachStateLock
} from "./flag-state";
import { resolveBeachId } from "./beaches";
import { prisma } from "./prisma";
import { beachPageSchema, beachPagination } from "@/domain/admin/beach-pagination";

export async function getAdminBeachPage(input: unknown = {}) {
  const filters = beachPageSchema.parse(input);
  const where: Prisma.BeachWhereInput = {
    ...(filters.status === "all" ? {} : { isActive: filters.status === "active" }),
    ...(filters.query ? { OR: ["name", "municipality", "officialCode"].map((field) => ({
      [field]: { contains: filters.query, mode: "insensitive" }
    })) } : {})
  };
  const pagination = beachPagination(filters, await prisma.beach.count({ where }));
  const beaches = await prisma.beach.findMany({ where, include: { flagState: true },
    orderBy: [{ name: "asc" }, { id: "asc" }], skip: pagination.skip, take: pagination.pageSize });
  const results = [];
  for (const beach of beaches) results.push({
    id: beach.id, slug: beach.slug, name: beach.name, municipality: beach.municipality,
    country: beach.country, hasLifeguard: beach.hasLifeguard, waterCategory: beach.waterCategory, status: beach.isActive ? "active" : "inactive",
    currentState: await getOrCalculateBeachState(beach.id, beach.flagState)
  });
  return { beaches: results, pagination };
}

export function getAdminBeachOptions() {
  return prisma.beach.findMany({ select: { id: true, name: true, municipality: true }, orderBy: [{ name: "asc" }, { id: "asc" }] });
}

export async function getAdminSummary() {
  await refreshExpiredBeachStates();
  const [totalBeaches, confirmed, conflict, noDataOrStale, recentReports] =
    await Promise.all([
      prisma.beach.count(),
      prisma.flagState.count({ where: { status: "confirmed" } }),
      prisma.flagState.count({ where: { status: "conflict" } }),
      prisma.beach.count({
        where: {
          OR: [
            { flagState: null },
            { flagState: { status: { in: ["no_data", "stale"] } } }
          ]
        }
      }),
      prisma.flagReport.count({
        where: {
          createdAt: {
            gte: new Date(Date.now() - 24 * 60 * 60_000)
          }
        }
      })
    ]);
  const attentionBeaches = await prisma.beach.findMany({
    where: {
      OR: [
        { flagState: null },
        {
          flagState: {
            status: {
              in: ["conflict", "stale", "low_confidence", "candidate", "no_data"]
            }
          }
        }
      ]
    },
    include: { flagState: true },
    orderBy: { name: "asc" },
    take: 10
  });

  return {
    totalBeaches,
    confirmed,
    conflict,
    noDataOrStale,
    recentReports,
    attentionBeaches: attentionBeaches.map((beach) => {
      const signal = mapStateStatusToModerationSignal(beach.flagState?.status);

      return {
        id: beach.id,
        slug: beach.slug,
        name: beach.name,
        municipality: beach.municipality,
        currentState: serializePersistedState(beach.flagState),
        reason: signal?.reason ?? "Praia sem estado calculado.",
        priority: signal?.priority ?? "medium",
        recommendedAction: getRecommendedAction(signal?.type)
      };
    })
  };
}

export async function getAdminReports(input: unknown) {
  const filters = adminReportsFilterSchema.parse(input);
  const where: Prisma.FlagReportWhereInput = {};

  if (filters.beachId) {
    where.beachId = filters.beachId;
  }

  if (filters.color) {
    where.flagColor = filters.color;
  }

  if (filters.last24h) {
    where.createdAt = {
      gte: new Date(Date.now() - 24 * 60 * 60_000)
    };
  }

  if (filters.sourceType) {
    where.source = {
      type: mapDomainSourceTypeFilter(filters.sourceType)
    };
  }

  const reports = await prisma.flagReport.findMany({
    where,
    include: {
      beach: true,
      source: true,
      photoEvidence: true
    },
    orderBy: { reportedAt: "desc" },
    take: filters.limit
  });

  return reports.map((report) => ({
    id: report.id,
    beachId: report.beachId,
    beachName: report.beach.name,
    beachSlug: report.beach.slug,
    color: report.flagColor,
    sourceId: report.sourceId,
    sourceType: mapPrismaSourceType(report.source.type, report.metadata),
    sourceName: report.source.name,
    reportedAt: report.reportedAt,
    rejectedAt: report.rejectedAt,
    note: readStringMetadata(report.metadata, "note"),
    score: null,
    metadata: report.metadata,
    photoEvidence: report.photoEvidence
      ? {
          id: report.photoEvidence.id,
          fileUrl: report.photoEvidence.fileUrl,
          evidenceTrustScore: report.photoEvidence.evidenceTrustScore,
          validationStatus: report.photoEvidence.validationStatus,
          duplicateDetected: report.photoEvidence.duplicateDetected,
          distanceToBeachMeters: report.photoEvidence.distanceToBeachMeters,
          fileLastModifiedAt: report.photoEvidence.fileLastModifiedAt,
          submittedAtServer: report.photoEvidence.submittedAtServer
        }
      : null
  }));
}

export async function getAdminBeaches() {
  await refreshExpiredBeachStates();
  const beaches = await prisma.beach.findMany({
    include: { flagState: true },
    orderBy: { name: "asc" }
  });

  return beaches.map((beach) => ({
    id: beach.id,
    name: beach.name,
    slug: beach.slug,
    municipality: beach.municipality,
    country: beach.country,
    latitude: beach.latitude,
    longitude: beach.longitude,
    hasLifeguard: beach.hasLifeguard, waterCategory: beach.waterCategory,
    status: beach.isActive ? "active" : "inactive",
    currentState: serializePersistedState(beach.flagState)
  }));
}

export async function createAdminBeach(input: unknown) {
  const data = createAdminBeachSchema.parse(input);
  const beach = await prisma.beach.create({
    data: {
      name: data.name,
      slug: slugify(data.name),
      municipality: data.municipality,
      country: data.country,
      latitude: data.latitude,
      longitude: data.longitude,
      hasLifeguard: data.hasLifeguard,
      waterCategory: data.waterCategory,
      isActive: data.status === "active"
    }
  });

  await prisma.moderationEvent.create({
    data: {
      beachId: beach.id,
      action: "beach_updated",
      notes: "Praia criada no painel admin.",
      metadata: data
    }
  });

  return beach;
}

export async function updateAdminBeach(id: string, input: unknown) {
  const data = updateAdminBeachSchema.parse(input);
  const beach = await prisma.beach.findFirst({
    where: { OR: [{ id }, { slug: id }] },
    select: { id: true }
  });

  if (!beach) {
    notFound("Praia não encontrada");
  }

  const updatedBeach = await prisma.beach.update({
    where: { id: beach.id },
    data: {
      name: data.name,
      slug: data.name ? slugify(data.name) : undefined,
      municipality: data.municipality,
      country: data.country,
      latitude: data.latitude,
      longitude: data.longitude,
      hasLifeguard: data.hasLifeguard,
      waterCategory: data.waterCategory,
      isActive: data.status ? data.status === "active" : undefined
    }
  });

  await prisma.moderationEvent.create({
    data: {
      beachId: beach.id,
      action: "beach_updated",
      notes: "Dados básicos da praia editados no painel admin.",
      metadata: data
    }
  });

  return updatedBeach;
}

export async function getAdminBeachDetail(id: string) {
  const beach = await prisma.beach.findFirst({
    where: { OR: [{ id }, { slug: id }] },
    include: {
      flagState: true,
      cameras: {
        orderBy: { name: "asc" },
        include: {
          snapshots: {
            orderBy: { capturedAt: "desc" },
            take: 3
          }
        }
      },
      adminOverrides: {
        where: {
          isActive: true,
          OR: [
            { endsAt: { gt: new Date() } },
            {
              endsAt: null,
              startsAt: { gt: new Date(Date.now() - LEGACY_OVERRIDE_MINUTES * 60_000) }
            }
          ]
        },
        orderBy: { createdAt: "desc" },
        take: 1
      },
      moderation: {
        orderBy: { createdAt: "desc" },
        include: { actorUser: { select: { displayName: true, email: true } } },
        take: 20
      }
    }
  });

  if (!beach) {
    notFound("Praia não encontrada");
  }

  const reports = await getAdminReports({
    beachId: beach.id,
    last24h: false,
    limit: 50
  });
  const state = serializePublicState(await getOrCalculateBeachState(beach.id, beach.flagState));

  return {
    id: beach.id,
    name: beach.name,
    slug: beach.slug,
    municipality: beach.municipality,
    country: beach.country,
    latitude: beach.latitude,
    longitude: beach.longitude,
    hasLifeguard: beach.hasLifeguard, waterCategory: beach.waterCategory,
    status: beach.isActive ? "active" : "inactive",
    currentState: state,
    breakdownReason: formatStateBreakdownReason(state),
    reports,
    cameras: beach.cameras.map((camera) => ({
      id: camera.id,
      name: camera.name,
      provider: camera.provider,
      snapshotUrl: camera.snapshotUrl,
      streamUrl: camera.streamUrl,
      stillImageUrl: camera.stillImageUrl,
      mode: camera.mode,
      isActive: camera.isActive,
      lastSnapshotAt: camera.lastSnapshotAt,
      snapshots: camera.snapshots.map((snapshot) => ({
        id: snapshot.id,
        imageUrl: snapshot.imageUrl,
        capturedAt: snapshot.capturedAt,
        duplicateDetected: snapshot.duplicateDetected,
        usabilityStatus: snapshot.usabilityStatus,
        observedFlagColor: snapshot.observedFlagColor
      }))
    })),
    activeOverride: beach.adminOverrides[0]
      ? {
          id: beach.adminOverrides[0].id,
          color: beach.adminOverrides[0].flagColor,
          reason: beach.adminOverrides[0].reason,
          endsAt: (beach.adminOverrides[0].endsAt ?? new Date(beach.adminOverrides[0].startsAt.getTime() + LEGACY_OVERRIDE_MINUTES * 60_000)).toISOString()
        }
      : null,
    moderationEvents: beach.moderation.map((event) => ({
      id: event.id,
      action: event.action,
      actorName: event.actorUser?.displayName ?? event.actorUser?.email ?? event.actorUserId,
      notes: event.notes,
      createdAt: event.createdAt,
      metadata: event.metadata
    }))
  };
}

export async function applyAdminOverride(id: string, input: unknown, actorUserId: string) {
  const data = createAdminOverrideSchema.parse(input);
  const beachId = await resolveBeachId(id, { includeHidden: true });
  return withBeachStateLock(beachId, async (tx) => {
    const now = new Date();
    const endsAt = new Date(now.getTime() + data.durationMinutes * 60_000);
    await tx.adminOverride.updateMany({
      where: { beachId, isActive: true },
      data: { isActive: false }
    });
    const override = await tx.adminOverride.create({
      data: {
        beachId,
        adminUserId: actorUserId,
        flagColor: data.color,
        reason: data.reason,
        startsAt: now,
        endsAt
      }
    });
    await tx.moderationEvent.create({
      data: {
        beachId,
        actorUserId,
        action: "override_created",
        notes: data.reason,
        metadata: { overrideId: override.id, color: data.color, endsAt: endsAt.toISOString() }
      }
    });
    await tx.moderationQueueItem.updateMany({
      where: { beachId, type: "conflicting_reports", status: { in: ["open", "in_review"] } },
      data: {
        status: "resolved",
        resolvedByUserId: actorUserId,
        resolvedAt: now,
        resolutionNote: data.reason
      }
    });
    const { state } = await calculateAndPersistBeachState(tx, beachId, now);
    return { override, state };
  });
}

export async function removeAdminOverride(id: string, actorUserId: string) {
  const beachId = await resolveBeachId(id, { includeHidden: true });
  return withBeachStateLock(beachId, async (tx) => {
    const removed = await tx.adminOverride.updateMany({
      where: { beachId, isActive: true },
      data: { isActive: false }
    });
    if (removed.count) {
      await tx.moderationEvent.create({
        data: {
          beachId,
          actorUserId,
          action: "override_removed",
          notes: "Correção manual removida."
        }
      });
    }
    const { state } = await calculateAndPersistBeachState(tx, beachId, new Date());
    return { state };
  });
}

export async function recalculateAdminBeachState(id: string) {
  const beach = await prisma.beach.findFirst({
    where: { OR: [{ id }, { slug: id }] },
    select: { id: true }
  });

  if (!beach) {
    notFound("Praia não encontrada");
  }

  return recalculateBeachState(beach.id);
}

export async function updateSourceTrust(sourceId: string, trusted: boolean) {
  const source = await prisma.source.findUnique({
    where: { id: sourceId },
    include: { user: true }
  });

  if (!source) {
    notFound("Fonte não encontrada");
  }

  if (source.userId) {
    await prisma.user.update({
      where: { id: source.userId },
      data: { isTrusted: trusted }
    });
  }

  const updatedSource = await prisma.source.update({
    where: { id: sourceId },
    data: {
      type: trusted && source.type === "normal_user" ? "trusted_user" : source.type
    }
  });

  await prisma.moderationEvent.create({
    data: {
      action: trusted ? "source_marked_trusted" : "source_marked_untrusted",
      notes: trusted
        ? "Fonte marcada como trusted."
        : "Fonte desmarcada como trusted.",
      metadata: { sourceId }
    }
  });

  return updatedSource;
}



function mapDomainSourceTypeFilter(sourceType: string) {
  if (sourceType === "normal_user_new") {
    return "normal_user";
  }

  if (sourceType.startsWith("camera_ml")) {
    return "camera_ml";
  }

  return sourceType as Prisma.EnumSourceTypeFilter["equals"];
}

function readStringMetadata(metadata: unknown, key: string): string | undefined {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return undefined;
  }

  const value = (metadata as Record<string, unknown>)[key];

  return typeof value === "string" ? value : undefined;
}

function getRecommendedAction(type: string | undefined) {
  if (type === "conflicting_reports") {
    return "Rever reports recentes e confirmar a cor.";
  }

  if (type === "low_confidence_state") {
    return "Pedir nova observação ou fonte verificada.";
  }

  if (type === "stale_beach") {
    return "Recolher dados recentes.";
  }

  return "Gerar fila de moderação e rever manualmente.";
}

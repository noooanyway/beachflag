import type { Prisma } from "@prisma/client";
import {
  createAdminCameraSchema,
  updateAdminCameraSchema,
  updateCameraSnapshotSchema
} from "@/domain/admin/validation";
import {
  assertCameraCanCapture,
  mapUsabilityStatusToIsUsable
} from "@/domain/cameras/snapshot";
import { badRequest, notFound } from "@/lib/api/errors";
import {
  storeCameraSnapshotBytes,
  storeCameraSnapshotFile
} from "@/lib/cameras/snapshot-storage";
import { prisma } from "./prisma";
import { downloadCameraSnapshot } from "@/lib/cameras/snapshot-download";
import { cameraLocationSchema } from "@/domain/cameras/location";
import { cameraCatalogueIssues } from "@/domain/cameras/catalogue";

const SNAPSHOT_HISTORY_LIMIT = 50;

export async function listAdminCameras(filters: { query?: string; status?: string } = {}) {
  const cameras = await prisma.camera.findMany({
    where: {
      ...(filters.status && ["candidate", "reviewing", "validated", "discarded"].includes(filters.status)
        ? { catalogueStatus: filters.status as "candidate" | "reviewing" | "validated" | "discarded" } : {}),
      ...(filters.query?.trim() ? { OR: [
        { name: { contains: filters.query.trim().slice(0, 120), mode: "insensitive" as const } },
        { provider: { contains: filters.query.trim().slice(0, 120), mode: "insensitive" as const } },
        { beach: { name: { contains: filters.query.trim().slice(0, 120), mode: "insensitive" as const } } }
      ] } : {})
    },
    include: {
      beach: true,
      snapshots: {
        orderBy: { capturedAt: "desc" },
        take: 1
      }
    },
    orderBy: [{ beach: { name: "asc" } }, { name: "asc" }]
  });

  return cameras.map(serializeCameraListItem);
}

export async function createAdminCamera(input: unknown, actorUserId?: string) {
  const data = createAdminCameraSchema.parse(input);

  const beach = await prisma.beach.findUnique({
    where: { id: data.beachId },
    select: { id: true }
  });

  if (!beach) {
    notFound("Praia não encontrada.");
  }

  return prisma.$transaction(async (tx) => {
    const camera = await tx.camera.create({
      data: {
        beachId: data.beachId,
        name: data.name,
        provider: normalizeOptionalString(data.provider),
        sourcePageUrl: data.sourcePageUrl,
        latitude: data.latitude, longitude: data.longitude,
        locationVerified: data.locationVerified, locationNotes: data.locationNotes,
        catalogueStatus: data.catalogueStatus,
        flagVisibility: data.flagVisibility,
        usagePermission: data.usagePermission,
        publicPlaybackEnabled: data.publicPlaybackEnabled,
        snapshotUrl: data.snapshotUrl,
        streamUrl: data.streamUrl,
        stillImageUrl: data.snapshotUrl,
        mode: data.mode,
        isActive: data.isActive,
        notes: data.notes,
        roiMetadata: data.roiMetadata as Prisma.InputJsonValue | undefined
      },
      include: { beach: true }
    });

    await tx.moderationEvent.create({
      data: {
        beachId: camera.beachId,
        actorUserId,
        action: "camera_created",
        notes: "Câmara criada no painel admin.",
        metadata: { cameraId: camera.id, publicPlaybackEnabled: camera.publicPlaybackEnabled }
      }
    });

    return camera;
  });
}

export async function getAdminCameraDetail(id: string) {
  const camera = await prisma.camera.findUnique({
    where: { id },
    include: {
      beach: true,
      snapshots: {
        orderBy: { capturedAt: "desc" },
        take: SNAPSHOT_HISTORY_LIMIT
      },
      mlObservations: {
        orderBy: { observedAt: "desc" },
        take: 1
      }
    }
  });

  if (!camera) {
    notFound("Câmara não encontrada.");
  }

  return serializeCameraDetail(camera);
}

export async function updateAdminCamera(id: string, input: unknown, actorUserId?: string) {
  const parsed = updateAdminCameraSchema.parse(input);
  // Deactivation/revocation also stops public playback, including the quick action.
  const revoked = parsed.isActive === false || parsed.usagePermission === "denied" || parsed.catalogueStatus === "discarded";
  const data = { ...parsed, ...(revoked && parsed.publicPlaybackEnabled !== true ? { publicPlaybackEnabled: false } : {}) };
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Camera" WHERE id = ${id} FOR UPDATE`;
    const current = await tx.camera.findUnique({
      where: { id },
    });

    if (!current) {
      notFound("Câmara não encontrada.");
    }
    const issues = cameraCatalogueIssues({ ...current, ...data });
    if (issues.length) badRequest(issues.join(" "));
    cameraLocationSchema.parse({
      latitude: data.latitude === undefined ? current.latitude : data.latitude,
      longitude: data.longitude === undefined ? current.longitude : data.longitude,
      locationVerified: data.locationVerified ?? current.locationVerified,
    });

    if (data.beachId) {
      const beach = await tx.beach.findUnique({
        where: { id: data.beachId },
        select: { id: true }
      });

      if (!beach) {
        notFound("Praia não encontrada.");
      }
    }

    const camera = await tx.camera.update({
      where: { id },
      data: {
        beachId: data.beachId,
        name: data.name,
        sourcePageUrl: data.sourcePageUrl,
        latitude: data.latitude, longitude: data.longitude,
        locationVerified: data.locationVerified, locationNotes: data.locationNotes,
        catalogueStatus: data.catalogueStatus,
        flagVisibility: data.flagVisibility,
        usagePermission: data.usagePermission,
        publicPlaybackEnabled: data.publicPlaybackEnabled,
        provider:
          data.provider === undefined
            ? undefined
            : normalizeOptionalString(data.provider),
        snapshotUrl: data.snapshotUrl,
        streamUrl: data.streamUrl,
        stillImageUrl:
          data.snapshotUrl === undefined ? undefined : data.snapshotUrl,
        mode: data.mode,
        isActive: data.isActive,
        notes: data.notes,
        roiMetadata: data.roiMetadata as Prisma.InputJsonValue | undefined
      },
      include: {
        beach: true,
        snapshots: {
          orderBy: { capturedAt: "desc" },
          take: SNAPSHOT_HISTORY_LIMIT
        }
      }
    });

    await tx.moderationEvent.create({
      data: {
        beachId: camera.beachId,
        actorUserId,
        action: resolveCameraUpdateAction(current.isActive, camera.isActive),
        notes: "Câmara editada no painel admin.",
        metadata: { cameraId: camera.id, catalogueStatus: camera.catalogueStatus,
          previousPublicPlaybackEnabled: current.publicPlaybackEnabled, publicPlaybackEnabled: camera.publicPlaybackEnabled,
          previousCatalogueStatus: current.catalogueStatus,
          previousLocation: { latitude: current.latitude, longitude: current.longitude, verified: current.locationVerified, notes: current.locationNotes },
          location: { latitude: camera.latitude, longitude: camera.longitude, verified: camera.locationVerified, notes: camera.locationNotes } }
      }
    });

    return serializeCameraDetail(camera);
  });
}

export async function captureCameraSnapshot(id: string) {
  const camera = await prisma.camera.findUnique({
    where: { id },
    include: { beach: true }
  });

  if (!camera) {
    notFound("Câmara não encontrada.");
  }

  try {
    assertCameraCanCapture(camera);
  } catch (error) {
    badRequest(error instanceof Error ? error.message : "Câmara inválida.");
  }

  const snapshotUrl = camera.snapshotUrl;
  if (!snapshotUrl) {
    badRequest("A câmara não tem snapshotUrl configurada.");
  }

  const { bytes, mimeType } = await downloadCameraSnapshot(snapshotUrl);
  const stored = await storeCameraSnapshotBytes({ bytes, mimeType });

  if (!stored.validation.valid) {
    badRequest(stored.validation.reason ?? "Snapshot inválido.");
  }

  const duplicateDetected = await hasDuplicateSnapshot(stored.imageHash);
  const now = new Date();

  const snapshot = await prisma.cameraSnapshot.create({
    data: {
      cameraId: camera.id,
      beachId: camera.beachId,
      imageUrl: stored.fileUrl,
      sourceType: "url_fetch",
      capturedAt: now,
      fetchedAtServer: now,
      originalSnapshotUrl: snapshotUrl,
      fileSizeBytes: stored.fileSizeBytes,
      mimeType: stored.mimeType,
      imageHash: stored.imageHash,
      duplicateDetected,
      roiMetadata: camera.roiMetadata as Prisma.InputJsonValue | undefined,
      metadata: {
        cameraMode: camera.mode
      }
    }
  });

  await prisma.camera.update({
    where: { id: camera.id },
    data: { lastSnapshotAt: now }
  });

  await prisma.moderationEvent.create({
    data: {
      beachId: camera.beachId,
      action: "camera_snapshot_captured",
      notes: "Snapshot capturado a partir da URL da câmara.",
      metadata: { cameraId: camera.id, snapshotId: snapshot.id, duplicateDetected }
    }
  });

  return serializeCameraSnapshot(snapshot);
}

export async function uploadCameraSnapshot(id: string, file: File) {
  if (!file || file.size === 0) {
    badRequest("Seleciona uma imagem para upload.");
  }

  const camera = await prisma.camera.findUnique({
    where: { id },
    include: { beach: true }
  });

  if (!camera) {
    notFound("Câmara não encontrada.");
  }

  const stored = await storeCameraSnapshotFile(file);

  if (!stored.validation.valid) {
    badRequest(stored.validation.reason ?? "Snapshot inválido.");
  }

  const duplicateDetected = await hasDuplicateSnapshot(stored.imageHash);
  const now = new Date();

  const snapshot = await prisma.cameraSnapshot.create({
    data: {
      cameraId: camera.id,
      beachId: camera.beachId,
      imageUrl: stored.fileUrl,
      sourceType: "manual_upload",
      capturedAt: now,
      fetchedAtServer: now,
      fileSizeBytes: stored.fileSizeBytes,
      mimeType: stored.mimeType,
      imageHash: stored.imageHash,
      duplicateDetected,
      roiMetadata: camera.roiMetadata as Prisma.InputJsonValue | undefined,
      metadata: {
        originalFileName: file.name,
        cameraMode: camera.mode
      }
    }
  });

  await prisma.camera.update({
    where: { id: camera.id },
    data: { lastSnapshotAt: now }
  });

  await prisma.moderationEvent.create({
    data: {
      beachId: camera.beachId,
      action: "camera_snapshot_uploaded",
      notes: "Snapshot carregado manualmente no painel admin.",
      metadata: { cameraId: camera.id, snapshotId: snapshot.id, duplicateDetected }
    }
  });

  return serializeCameraSnapshot(snapshot);
}

export async function listCameraSnapshots(cameraId: string) {
  const camera = await prisma.camera.findUnique({
    where: { id: cameraId },
    select: { id: true }
  });

  if (!camera) {
    notFound("Câmara não encontrada.");
  }

  const snapshots = await prisma.cameraSnapshot.findMany({
    where: { cameraId },
    orderBy: { capturedAt: "desc" },
    take: SNAPSHOT_HISTORY_LIMIT
  });

  return snapshots.map(serializeCameraSnapshot);
}

export async function updateCameraSnapshot(id: string, input: unknown) {
  const data = updateCameraSnapshotSchema.parse(input);
  const current = await prisma.cameraSnapshot.findUnique({
    where: { id }
  });

  if (!current) {
    notFound("Snapshot não encontrado.");
  }

  const snapshot = await prisma.cameraSnapshot.update({
    where: { id },
    data: {
      usabilityStatus: data.usabilityStatus,
      isUsable: data.usabilityStatus
        ? mapUsabilityStatusToIsUsable(data.usabilityStatus)
        : undefined,
      observedFlagColor: data.observedFlagColor,
      notes: data.notes,
      roiMetadata: data.roiMetadata as Prisma.InputJsonValue | undefined
    }
  });

  await prisma.moderationEvent.create({
    data: {
      beachId: snapshot.beachId,
      action: "camera_snapshot_updated",
      notes: buildSnapshotUpdateNote(current, snapshot),
      metadata: {
        cameraId: snapshot.cameraId,
        snapshotId: snapshot.id,
        usabilityStatus: snapshot.usabilityStatus,
        observedFlagColor: snapshot.observedFlagColor
      }
    }
  });

  return serializeCameraSnapshot(snapshot);
}

async function hasDuplicateSnapshot(imageHash: string) {
  const existing = await prisma.cameraSnapshot.findFirst({
    where: { imageHash },
    select: { id: true }
  });

  return Boolean(existing);
}

function resolveCameraUpdateAction(wasActive: boolean, isActive: boolean) {
  if (!wasActive && isActive) {
    return "camera_activated";
  }

  if (wasActive && !isActive) {
    return "camera_deactivated";
  }

  return "camera_updated";
}

function buildSnapshotUpdateNote(
  before: { usabilityStatus: string; observedFlagColor: string | null },
  after: { usabilityStatus: string; observedFlagColor: string | null }
) {
  if (before.observedFlagColor !== after.observedFlagColor) {
    return "Cor observada do snapshot atualizada.";
  }

  if (before.usabilityStatus !== after.usabilityStatus) {
    return "Estado de utilidade do snapshot atualizado.";
  }

  return "Snapshot atualizado no painel admin.";
}

function normalizeOptionalString(value: string | null | undefined) {
  const normalized = value?.trim();

  return normalized ? normalized : null;
}

function serializeCameraListItem(
  camera: Prisma.CameraGetPayload<{
    include: {
      beach: true;
      snapshots: true;
    };
  }>
) {
  return {
    id: camera.id,
    beachId: camera.beachId,
    beachName: camera.beach.name,
    name: camera.name,
    provider: camera.provider,
    sourcePageUrl: camera.sourcePageUrl,
    catalogueStatus: camera.catalogueStatus,
    flagVisibility: camera.flagVisibility,
    usagePermission: camera.usagePermission,
    publicPlaybackEnabled: camera.publicPlaybackEnabled,
    snapshotUrl: camera.snapshotUrl,
    streamUrl: camera.streamUrl,
    mode: camera.mode,
    isActive: camera.isActive,
    lastSnapshotAt: camera.lastSnapshotAt,
    latestSnapshot: camera.snapshots[0]
      ? serializeCameraSnapshot(camera.snapshots[0])
      : null,
    latitude: camera.latitude, longitude: camera.longitude,
    locationVerified: camera.locationVerified, locationNotes: camera.locationNotes,
  };
}

function serializeCameraDetail(
  camera: Prisma.CameraGetPayload<{
    include: {
      beach: true;
      snapshots: true;
    };
  }> & { mlObservations?: Array<{ flagColor: string; confidence: number; observedAt: Date; rawPayload: Prisma.JsonValue }> }
) {
  const observation = camera.mlObservations?.[0];
  const payload = observation?.rawPayload && typeof observation.rawPayload === "object" && !Array.isArray(observation.rawPayload) ? observation.rawPayload : null;
  const modelVersion = typeof payload?.modelVersion === "string" ? payload.modelVersion : null;
  return {
    id: camera.id,
    beachId: camera.beachId,
    beachName: camera.beach.name,
    name: camera.name,
    provider: camera.provider,
    sourcePageUrl: camera.sourcePageUrl,
    catalogueStatus: camera.catalogueStatus,
    flagVisibility: camera.flagVisibility,
    usagePermission: camera.usagePermission,
    publicPlaybackEnabled: camera.publicPlaybackEnabled,
    snapshotUrl: camera.snapshotUrl,
    streamUrl: camera.streamUrl,
    mode: camera.mode,
    isActive: camera.isActive,
    notes: camera.notes,
    roiMetadata: camera.roiMetadata,
    lastSnapshotAt: camera.lastSnapshotAt,
    latestVision: observation ? {
      flagColor: observation.flagColor, confidence: observation.confidence, observedAt: observation.observedAt, modelVersion,
      simulated: payload?.simulated === true || Boolean(modelVersion && /^(mock|demo|simulat)/i.test(modelVersion))
    } : null,
    latitude: camera.latitude, longitude: camera.longitude,
    locationVerified: camera.locationVerified, locationNotes: camera.locationNotes,
    snapshots: camera.snapshots.map(serializeCameraSnapshot)
  };
}

function serializeCameraSnapshot(snapshot: {
  id: string;
  cameraId: string;
  beachId: string;
  imageUrl: string;
  sourceType: string;
  capturedAt: Date;
  fetchedAtServer: Date;
  originalSnapshotUrl: string | null;
  fileSizeBytes: number | null;
  mimeType: string | null;
  imageHash: string;
  duplicateDetected: boolean;
  isUsable: boolean | null;
  usabilityStatus: string;
  observedFlagColor: string | null;
  roiMetadata: Prisma.JsonValue | null;
  notes: string | null;
  metadata: Prisma.JsonValue | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: snapshot.id,
    cameraId: snapshot.cameraId,
    beachId: snapshot.beachId,
    imageUrl: snapshot.imageUrl,
    sourceType: snapshot.sourceType,
    capturedAt: snapshot.capturedAt,
    fetchedAtServer: snapshot.fetchedAtServer,
    originalSnapshotUrl: snapshot.originalSnapshotUrl,
    fileSizeBytes: snapshot.fileSizeBytes,
    mimeType: snapshot.mimeType,
    imageHash: snapshot.imageHash,
    duplicateDetected: snapshot.duplicateDetected,
    isUsable: snapshot.isUsable,
    usabilityStatus: snapshot.usabilityStatus,
    observedFlagColor: snapshot.observedFlagColor,
    roiMetadata: snapshot.roiMetadata,
    notes: snapshot.notes,
    metadata: snapshot.metadata,
    createdAt: snapshot.createdAt,
    updatedAt: snapshot.updatedAt
  };
}

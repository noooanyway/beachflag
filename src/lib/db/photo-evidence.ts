import type { PhotoEvidenceValidationStatus, Prisma } from "@prisma/client";
import {
  calculateEvidenceTrustScore
} from "@/domain/evidence/evidenceTrust";
import { calculateDistanceMeters } from "@/domain/evidence/distance";
import { rejectPhotoEvidenceSchema } from "@/domain/admin/validation";
import { badRequest, notFound } from "@/lib/api/errors";
import type { StoredPhotoUpload } from "@/lib/evidence/storage";
import { mediaRetentionCutoff } from "@/lib/evidence/private-storage";
import { calculateAndPersistBeachState, withBeachStateLock } from "./flag-state";
import { prisma } from "./prisma";
import { createReputationEventInTransaction } from "./reputation";

export interface PhotoEvidenceUploadInput {
  file: File;
  capturedAtClient?: Date | null;
  fileLastModifiedAt?: Date | null;
  userLatitude?: number | null;
  userLongitude?: number | null;
  locationAccuracyMeters?: number | null;
}

export async function createPhotoEvidenceForReport(tx: Prisma.TransactionClient, input: {
  beachId: string;
  flagReportId: string;
  upload: PhotoEvidenceUploadInput;
  storedPhoto: StoredPhotoUpload;
}) {
  const { storedPhoto } = input;

  if (!storedPhoto.validation.valid) {
    badRequest("Foto inválida", { reasons: storedPhoto.validation.reasons });
  }

  const [beach, duplicate] = await Promise.all([
    tx.beach.findUnique({
      where: { id: input.beachId },
      select: { latitude: true, longitude: true }
    }),
    tx.photoEvidence.findFirst({
      where: { imageHash: storedPhoto.imageHash },
      select: { id: true }
    })
  ]);

  if (!beach) {
    notFound("Praia não encontrada");
  }

  const distanceToBeachMeters =
    input.upload.userLatitude !== null &&
    input.upload.userLatitude !== undefined &&
    input.upload.userLongitude !== null &&
    input.upload.userLongitude !== undefined
      ? calculateDistanceMeters(
          {
            latitude: input.upload.userLatitude,
            longitude: input.upload.userLongitude
          },
          {
            latitude: beach.latitude,
            longitude: beach.longitude
          }
        )
      : null;
  const submittedAtServer = new Date();
  const duplicateDetected = Boolean(duplicate);
  const evidenceTrustScore = calculateEvidenceTrustScore({
    submittedAtServer,
    capturedAtClient: input.upload.capturedAtClient,
    fileLastModifiedAt: input.upload.fileLastModifiedAt,
    distanceToBeachMeters,
    locationAccuracyMeters: input.upload.locationAccuracyMeters,
    duplicateDetected,
    mimeType: storedPhoto.mimeType,
    fileSizeBytes: storedPhoto.fileSizeBytes
  });

  return tx.photoEvidence.create({
    data: {
      beachId: input.beachId,
      flagReportId: input.flagReportId,
      fileUrl: storedPhoto.fileUrl,
      originalFileName: storedPhoto.originalFileName,
      mimeType: storedPhoto.mimeType,
      fileSizeBytes: storedPhoto.fileSizeBytes,
      submittedAtServer,
      capturedAtClient: input.upload.capturedAtClient,
      fileLastModifiedAt: input.upload.fileLastModifiedAt,
      userLatitude: input.upload.userLatitude,
      userLongitude: input.upload.userLongitude,
      locationAccuracyMeters: input.upload.locationAccuracyMeters,
      distanceToBeachMeters,
      imageHash: storedPhoto.imageHash,
      duplicateDetected,
      evidenceTrustScore,
      validationStatus: "pending",
      metadata: {
        storage: "local",
        validationReasons: storedPhoto.validation.reasons
      }
    }
  });
}

export async function listRecentPhotoEvidence(limit = 100) {
  const safeLimit = Math.min(Math.max(limit, 1), 200);
  const evidence = await prisma.photoEvidence.findMany({
    include: {
      beach: true,
      flagReport: {
        include: { source: true }
      }
    },
    orderBy: { createdAt: "desc" },
    take: safeLimit
  });

  return evidence.map((item) => ({
    id: item.id,
    beachId: item.beachId,
    beachName: item.beach.name,
    beachSlug: item.beach.slug,
    flagReportId: item.flagReportId,
    fileUrl: item.createdAt >= mediaRetentionCutoff() ? item.fileUrl : "",
    originalFileName: item.originalFileName,
    mimeType: item.mimeType,
    fileSizeBytes: item.fileSizeBytes,
    submittedAtServer: item.submittedAtServer,
    capturedAtClient: item.capturedAtClient,
    fileLastModifiedAt: item.fileLastModifiedAt,
    distanceToBeachMeters: item.distanceToBeachMeters,
    duplicateDetected: item.duplicateDetected,
    evidenceTrustScore: item.evidenceTrustScore,
    validationStatus: item.validationStatus,
    rejectionReason: item.rejectionReason,
    reportColor: item.flagReport.flagColor,
    sourceType: item.flagReport.source.type
  }));
}

export function validatePhotoEvidence(id: string, actorUserId: string) {
  return moderatePhotoEvidence(id, "admin_validated", "Foto validada pela equipa de moderação.", actorUserId);
}

export function rejectPhotoEvidence(id: string, input: unknown, actorUserId: string) {
  const { reason } = rejectPhotoEvidenceSchema.parse(input);
  return moderatePhotoEvidence(id, "rejected", reason, actorUserId);
}

async function moderatePhotoEvidence(
  id: string, status: PhotoEvidenceValidationStatus, reason: string, actorUserId: string
) {
  const reference = await prisma.photoEvidence.findUnique({ where: { id }, select: { beachId: true } });
  if (!reference) notFound("Evidência fotográfica não encontrada.");
  return withBeachStateLock(reference.beachId, async (tx) => {
    const evidence = await tx.photoEvidence.findUnique({
      where: { id }, include: { flagReport: { select: { userId: true, rejectedAt: true } } }
    });
    if (!evidence) notFound("Evidência fotográfica não encontrada.");
    if (status === "admin_validated" && evidence.duplicateDetected) {
      badRequest("Uma fotografia duplicada não pode ser validada como evidência independente.");
    }
    if (evidence.validationStatus === status) {
      const { state } = await calculateAndPersistBeachState(tx, evidence.beachId, new Date());
      return { evidence, state };
    }
    const updated = await tx.photoEvidence.update({ where: { id }, data: {
      validationStatus: status, rejectionReason: status === "rejected" ? reason : null
    } });
    await tx.moderationEvent.create({ data: {
      beachId: evidence.beachId, reportId: evidence.flagReportId, actorUserId,
      action: status === "admin_validated" ? "photo_evidence_validated" : "photo_evidence_rejected",
      notes: reason, metadata: { photoEvidenceId: id, before: evidence.validationStatus, after: status }
    } });
    if (evidence.flagReport.userId) {
      // Set the net effect for this photo, rather than awarding points on every toggle.
      const previous = await tx.reputationEvent.aggregate({
        where: { flagReportId: evidence.flagReportId, userId: evidence.flagReport.userId,
          type: { in: ["photo_validated", "photo_rejected"] } }, _sum: { points: true }
      });
      const target = status === "admin_validated" ? 2 : -2;
      const delta = target - (previous._sum.points ?? 0);
      if (delta) await createReputationEventInTransaction(tx, {
        userId: evidence.flagReport.userId,
        type: status === "admin_validated" ? "photo_validated" : "photo_rejected",
        points: delta, reason, flagReportId: evidence.flagReportId, beachId: evidence.beachId,
        createdByUserId: actorUserId, metadata: { photoEvidenceId: id, netPoints: target }
      });
    }
    await tx.moderationQueueItem.updateMany({
      where: { photoEvidenceId: id, type: "photo_review", status: { in: ["open", "in_review"] } },
      data: { status: "resolved", resolvedByUserId: actorUserId, resolvedAt: new Date(), resolutionNote: reason }
    });
    const { state } = await calculateAndPersistBeachState(tx, evidence.beachId, new Date());
    return { evidence: updated, state };
  });
}

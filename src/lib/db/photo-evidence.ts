import type { PhotoEvidenceValidationStatus, Prisma } from "@prisma/client";
import {
  calculateEvidenceTrustScore,
  mapEvidenceTrustToReportConfidenceMultiplier
} from "@/domain/evidence/evidenceTrust";
import { calculateDistanceMeters } from "@/domain/evidence/distance";
import { rejectPhotoEvidenceSchema } from "@/domain/admin/validation";
import { badRequest, notFound } from "@/lib/api/errors";
import { storeEvidencePhoto } from "@/lib/evidence/storage";
import { recalculateBeachState } from "./flag-state";
import { prisma } from "./prisma";
import { createReputationEvent } from "./reputation";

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
}) {
  const storedPhoto = await storeEvidencePhoto(input.upload.file);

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

  const validationStatus =
    !duplicateDetected && evidenceTrustScore >= 0.8 ? "auto_validated" : "pending";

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
      validationStatus,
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
    fileUrl: item.fileUrl,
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

export async function validatePhotoEvidence(id: string) {
  const evidence = await updatePhotoEvidenceValidation(id, "admin_validated");

  await prisma.moderationEvent.create({
    data: {
      beachId: evidence.beachId,
      reportId: evidence.flagReportId,
      action: "photo_evidence_validated",
      notes: "Evidência fotográfica validada por admin.",
      metadata: { photoEvidenceId: evidence.id }
    }
  });

  if (
    evidence.previousValidationStatus !== "admin_validated" &&
    evidence.flagReport.userId
  ) {
    await createReputationEvent({
      userId: evidence.flagReport.userId,
      type: "photo_validated",
      reason: "Foto validada pela equipa de moderação.",
      flagReportId: evidence.flagReportId,
      beachId: evidence.beachId,
      metadata: { photoEvidenceId: evidence.id }
    });
  }

  const recalculated = await recalculateBeachState(evidence.beachId);

  return { evidence, state: recalculated.state };
}

export async function rejectPhotoEvidence(id: string, input: unknown) {
  const data = rejectPhotoEvidenceSchema.parse(input);
  const evidence = await updatePhotoEvidenceValidation(
    id,
    "rejected",
    data.reason
  );

  await prisma.moderationEvent.create({
    data: {
      beachId: evidence.beachId,
      reportId: evidence.flagReportId,
      action: "photo_evidence_rejected",
      notes: data.reason,
      metadata: { photoEvidenceId: evidence.id }
    }
  });

  if (
    evidence.previousValidationStatus !== "rejected" &&
    evidence.flagReport.userId
  ) {
    await createReputationEvent({
      userId: evidence.flagReport.userId,
      type: "photo_rejected",
      reason: data.reason,
      flagReportId: evidence.flagReportId,
      beachId: evidence.beachId,
      metadata: { photoEvidenceId: evidence.id }
    });
  }

  const recalculated = await recalculateBeachState(evidence.beachId);

  return { evidence, state: recalculated.state };
}

export function getEvidenceReportConfidenceMultiplier(input: {
  evidenceTrustScore: number;
  validationStatus: string;
  duplicateDetected: boolean;
}) {
  return mapEvidenceTrustToReportConfidenceMultiplier(
    input.evidenceTrustScore,
    input.validationStatus,
    input.duplicateDetected
  );
}

async function updatePhotoEvidenceValidation(
  id: string,
  status: PhotoEvidenceValidationStatus,
  rejectionReason?: string
) {
  const evidence = await prisma.photoEvidence.findUnique({
    where: { id },
    include: {
      flagReport: {
        select: { userId: true }
      }
    }
  });

  if (!evidence) {
    notFound("Evidência fotográfica não encontrada");
  }

  const updated = await prisma.photoEvidence.update({
    where: { id },
    data: {
      validationStatus: status,
      rejectionReason: status === "rejected" ? rejectionReason : null
    },
    include: {
      flagReport: {
        select: { userId: true }
      }
    }
  });

  return {
    ...updated,
    previousValidationStatus: evidence.validationStatus
  };
}

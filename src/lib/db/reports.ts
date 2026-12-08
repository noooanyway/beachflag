import type { Prisma } from "@prisma/client";
import type { FlagColor, SourceType } from "@/domain/flags";
import {
  canSubmitAuthenticatedReport,
  mapUserRoleToSourceType
} from "@/domain/auth/roles";
import { createFlagReportSchema } from "@/domain/flags/validation";
import { evaluateReportAntiSpam } from "@/domain/reports/antiSpam";
import { badRequest, conflict, forbidden } from "@/lib/api/errors";
import { storeEvidencePhoto } from "@/lib/evidence/storage";
import { removePreparedPhoto } from "@/lib/evidence/private-storage";
import { calculateDistanceMeters } from "@/lib/geo/distance";
import type { AuthUser } from "@/lib/auth/session";
import { mapDomainSourceTypeToPrismaSourceType, mapPrismaSourceType } from "./flag-mappers";
import { calculateAndPersistBeachState, withBeachStateLock } from "./flag-state";
import {
  createPhotoEvidenceForReport,
  type PhotoEvidenceUploadInput
} from "./photo-evidence";
import { prisma } from "./prisma";

export async function listRecentReports(beachId: string, limit = 50) {
  const safeLimit = Math.min(Math.max(limit, 1), 100);
  const reports = await prisma.flagReport.findMany({
    where: { beachId, rejectedAt: null },
    include: { source: true, photoEvidence: true },
    orderBy: { reportedAt: "desc" },
    take: safeLimit
  });

  return reports.map((report) => ({
    id: report.id,
    beachId: report.beachId,
    color: report.flagColor,
    sourceType: mapPrismaSourceType(report.source.type, report.metadata),
    reportedAt: report.reportedAt,
    createdAt: report.createdAt,
    distanceMeters: report.distanceMeters,
    evidenceStatus: report.evidenceStatus,
    evidencePhotoUrl: report.evidencePhotoUrl,
    reportConfidence: report.reportConfidence,
    note: readStringMetadata(report.metadata, "note"),
    photoEvidence: report.photoEvidence
      ? serializeReportPhotoEvidence(report.photoEvidence)
      : null
  }));
}

export async function createFlagReportForBeach(
  beachId: string,
  input: unknown,
  options: {
    photoEvidence?: PhotoEvidenceUploadInput;
    authenticatedUser?: AuthUser | null;
  } = {}
) {
  const reportInput = createFlagReportSchema.parse(input);
  const authenticatedUser = options.authenticatedUser;

  if (
    authenticatedUser &&
    !canSubmitAuthenticatedReport(authenticatedUser.status)
  ) {
    forbidden("Conta suspensa. Não podes submeter reports autenticados.");
  }

  const effectiveSourceType = authenticatedUser
    ? mapUserRoleToSourceType(authenticatedUser.role)
    : "normal_user_new";
  const effectiveSourceId =
    authenticatedUser?.id ??
    reportInput.anonymousUserKey ??
    "anonymous";
  // Decode, normalize and write before taking the beach row lock.
  const preparedPhoto = options.photoEvidence ? await storeEvidencePhoto(options.photoEvidence.file) : null;
  if (preparedPhoto && !preparedPhoto.validation.valid) badRequest("Foto inválida", { reasons: preparedPhoto.validation.reasons });
  try {
    return await withBeachStateLock(beachId, async (tx) => {
      const now = new Date();
      const { latitude, longitude } = reportInput.location ?? {};
      const beach = typeof latitude === "number" && typeof longitude === "number"
        ? await tx.beach.findUnique({
            where: { id: beachId },
            select: { latitude: true, longitude: true }
          })
        : null;
      const distanceMeters = beach && latitude !== undefined && longitude !== undefined
        ? calculateDistanceMeters({ latitude, longitude }, beach)
        : null;
      const source = await findOrCreateSource(
        effectiveSourceType,
        effectiveSourceId,
        authenticatedUser?.id,
        tx
      );
      const recentReportsForSource = await tx.flagReport.findMany({
        where: {
          beachId,
          sourceId: source.id,
          reportedAt: {
            gte: new Date(now.getTime() - 60 * 60_000)
          }
        },
        select: {
          beachId: true,
          sourceId: true,
          flagColor: true,
          reportedAt: true
        }
      });
      const antiSpamDecision = evaluateReportAntiSpam(
        {
          beachId,
          sourceId: source.id,
          color: reportInput.color,
          now
        },
        recentReportsForSource.map((report) => ({
          beachId: report.beachId,
          sourceId: report.sourceId,
          color: report.flagColor as FlagColor,
          reportedAt: report.reportedAt
        }))
      );

      if (!antiSpamDecision.allowed) {
        conflict(antiSpamDecision.message, { code: antiSpamDecision.code });
      }

      const createdReport = await tx.flagReport.create({
        data: {
          beachId,
          sourceId: source.id,
          userId: authenticatedUser?.id,
          flagColor: reportInput.color,
          reportedAt: now,
          latitude,
          longitude,
          distanceMeters,
          evidenceStatus: options.photoEvidence ? "photo" : "none",
          reportConfidence: reportInput.confidence,
          metadata: {
            ...reportInput.metadata,
            domainSourceType: effectiveSourceType,
            anonymousUserKey: reportInput.anonymousUserKey,
            authenticatedUserId: authenticatedUser?.id
          }
        },
        include: { source: true, photoEvidence: true }
      });

      const photoEvidence = options.photoEvidence && preparedPhoto
        ? await createPhotoEvidenceForReport(tx, {
            beachId,
            flagReportId: createdReport.id,
            upload: options.photoEvidence,
            storedPhoto: preparedPhoto
          })
        : null;

      await tx.moderationEvent.create({
        data: {
          beachId,
          reportId: createdReport.id,
          action: "report_created",
          actorUserId: authenticatedUser?.id,
          metadata: {
            domainSourceType: effectiveSourceType
          }
        }
      });

      const recalculated = await calculateAndPersistBeachState(tx, beachId, now, { rewardConsensus: true });

      return {
        report: {
          id: createdReport.id,
          beachId: createdReport.beachId,
          color: createdReport.flagColor,
          sourceType: mapPrismaSourceType(
            createdReport.source.type,
            createdReport.metadata
          ),
          reportedAt: createdReport.reportedAt,
          evidenceStatus: photoEvidence ? "photo" : createdReport.evidenceStatus,
          reportConfidence: createdReport.reportConfidence,
          note: readStringMetadata(createdReport.metadata, "note"),
          photoEvidence: photoEvidence
            ? serializeReportPhotoEvidence(photoEvidence)
            : null
        },
        state: recalculated.state
      };
    });
  } catch (error) {
    if (preparedPhoto?.fileUrl) {
      try {
        // A lost connection during commit has an uncertain outcome: consult the
        // database before deleting. If it is unavailable, the orphan sweep retries later.
        const attached = await prisma.photoEvidence.findFirst({ where: { fileUrl: preparedPhoto.fileUrl }, select: { id: true } });
        if (!attached) await removePreparedPhoto(preparedPhoto.fileUrl);
      } catch { console.error("Limpeza de uma imagem preparada adiada para a manutenção."); }
    }
    throw error;
  }
}

function serializeReportPhotoEvidence(photoEvidence: {
  id: string;
  fileUrl: string;
  evidenceTrustScore: number;
  validationStatus: string;
  duplicateDetected: boolean;
  distanceToBeachMeters: number | null;
  fileLastModifiedAt: Date | null;
  submittedAtServer: Date;
}) {
  return {
    id: photoEvidence.id,
    fileUrl: photoEvidence.fileUrl,
    evidenceTrustScore: photoEvidence.evidenceTrustScore,
    validationStatus: photoEvidence.validationStatus,
    duplicateDetected: photoEvidence.duplicateDetected,
    distanceToBeachMeters: photoEvidence.distanceToBeachMeters,
    fileLastModifiedAt: photoEvidence.fileLastModifiedAt,
    submittedAtServer: photoEvidence.submittedAtServer
  };
}

export async function findOrCreateSource(
  domainSourceType: SourceType,
  externalId: string,
  userId?: string | null,
  db: Prisma.TransactionClient = prisma
) {
  const prismaSourceType = mapDomainSourceTypeToPrismaSourceType(domainSourceType);
  const existingSource = await db.source.findFirst({
    where: {
      type: prismaSourceType,
      externalId,
      userId: userId ?? null
    }
  });

  if (existingSource) {
    return existingSource;
  }

  return db.source.create({
    data: {
      type: prismaSourceType,
      externalId,
      userId: userId ?? null,
      name: externalId
    }
  });
}

function readStringMetadata(metadata: unknown, key: string): string | undefined {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return undefined;
  }

  const value = (metadata as Record<string, unknown>)[key];

  return typeof value === "string" ? value : undefined;
}

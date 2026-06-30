import type { FlagColor, SourceType } from "@/domain/flags";
import { createFlagReportSchema } from "@/domain/flags/validation";
import { evaluateReportAntiSpam } from "@/domain/reports/antiSpam";
import { conflict } from "@/lib/api/errors";
import { mapDomainSourceTypeToPrismaSourceType, mapPrismaSourceType } from "./flag-mappers";
import { recalculateBeachState } from "./flag-state";
import { prisma } from "./prisma";

export async function listRecentReports(beachId: string, limit = 50) {
  const safeLimit = Math.min(Math.max(limit, 1), 100);
  const reports = await prisma.flagReport.findMany({
    where: { beachId },
    include: { source: true },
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
    note: readStringMetadata(report.metadata, "note")
  }));
}

export async function createFlagReportForBeach(
  beachId: string,
  input: unknown
) {
  const reportInput = createFlagReportSchema.parse(input);
  const now = new Date();
  const source = await findOrCreateSource(
    reportInput.sourceType,
    reportInput.sourceId ?? reportInput.anonymousUserKey ?? "anonymous"
  );
  const recentReportsForSource = await prisma.flagReport.findMany({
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

  const createdReport = await prisma.flagReport.create({
    data: {
      beachId,
      sourceId: source.id,
      flagColor: reportInput.color,
      reportedAt: reportInput.reportedAt ?? now,
      latitude: reportInput.location?.latitude,
      longitude: reportInput.location?.longitude,
      distanceMeters: reportInput.location?.distanceMeters,
      evidencePhotoUrl: reportInput.photoUrl,
      evidenceStatus: reportInput.evidence,
      reportConfidence: reportInput.confidence,
      metadata: {
        ...reportInput.metadata,
        domainSourceType: reportInput.sourceType,
        anonymousUserKey: reportInput.anonymousUserKey,
        externalSourceId: reportInput.sourceId
      }
    },
    include: { source: true }
  });

  await prisma.moderationEvent.create({
    data: {
      beachId,
      reportId: createdReport.id,
      action: "report_created",
      metadata: {
        domainSourceType: reportInput.sourceType
      }
    }
  });

  const recalculated = await recalculateBeachState(beachId);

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
      evidenceStatus: createdReport.evidenceStatus,
      reportConfidence: createdReport.reportConfidence,
      note: readStringMetadata(createdReport.metadata, "note")
    },
    state: recalculated.state
  };
}

export async function findOrCreateSource(
  domainSourceType: SourceType,
  externalId: string
) {
  const prismaSourceType = mapDomainSourceTypeToPrismaSourceType(domainSourceType);
  const existingSource = await prisma.source.findFirst({
    where: {
      type: prismaSourceType,
      externalId
    }
  });

  if (existingSource) {
    return existingSource;
  }

  return prisma.source.create({
    data: {
      type: prismaSourceType,
      externalId,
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

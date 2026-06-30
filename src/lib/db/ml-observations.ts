import type { FlagColor } from "@/domain/flags";
import { createMLObservationSchema } from "@/domain/flags/validation";
import {
  mapMLConfidenceToLevel,
  mapMLConfidenceToSourceType
} from "@/domain/ml/sourceType";
import { notFound } from "@/lib/api/errors";
import { recalculateBeachState } from "./flag-state";
import { findOrCreateSource } from "./reports";
import { prisma } from "./prisma";

export async function createMLObservation(input: unknown) {
  const observationInput = createMLObservationSchema.parse(input);
  const camera = await prisma.camera.findFirst({
    where: {
      id: observationInput.cameraId,
      beachId: observationInput.beachId
    }
  });

  if (!camera) {
    notFound("Câmara não encontrada para a praia indicada");
  }

  const now = new Date();
  const observedAt = observationInput.observedAt ?? now;
  const domainSourceType = mapMLConfidenceToSourceType(
    observationInput.confidence
  );
  const confidenceLevel = mapMLConfidenceToLevel(observationInput.confidence);
  const source = await findOrCreateSource(
    domainSourceType,
    `camera:${observationInput.cameraId}:ml`
  );
  const report = await prisma.flagReport.create({
    data: {
      beachId: observationInput.beachId,
      sourceId: source.id,
      flagColor: observationInput.predictedColor,
      reportedAt: observedAt,
      evidencePhotoUrl: observationInput.frameUrl,
      evidenceStatus: observationInput.frameUrl ? "photo" : "none",
      reportConfidence: observationInput.confidence,
      metadata: {
        domainSourceType,
        cameraId: observationInput.cameraId,
        frameUrl: observationInput.frameUrl,
        modelVersion: observationInput.modelVersion
      }
    }
  });
  const mlObservation = await prisma.mLObservation.create({
    data: {
      cameraId: observationInput.cameraId,
      sourceId: source.id,
      flagReportId: report.id,
      flagColor: observationInput.predictedColor as FlagColor,
      confidence: observationInput.confidence,
      confidenceLevel,
      observedAt,
      imageUrl: observationInput.frameUrl,
      rawPayload: {
        ...observationInput.rawPayload,
        modelVersion: observationInput.modelVersion
      }
    }
  });
  const recalculated = await recalculateBeachState(observationInput.beachId);

  return {
    observation: mlObservation,
    report,
    sourceType: domainSourceType,
    state: recalculated.state
  };
}

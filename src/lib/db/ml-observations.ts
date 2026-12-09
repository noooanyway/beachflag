import type { FlagColor } from "@/domain/flags";
import { createMLObservationSchema } from "@/domain/flags/validation";
import {
  mapMLConfidenceToLevel,
  mapMLConfidenceToSourceType
} from "@/domain/ml/sourceType";
import { badRequest, notFound } from "@/lib/api/errors";
import { calculateAndPersistBeachState, withBeachStateLock } from "./flag-state";
import { findOrCreateSource } from "./reports";
import { visionPublicationIssues } from "@/domain/ml/publication";

export async function createMLObservation(input: unknown) {
  const observationInput = createMLObservationSchema.parse(input);
  return withBeachStateLock(observationInput.beachId, async (tx) => {
    // Serialize publication with camera review so a revoked source cannot race a write.
    await tx.$queryRaw`SELECT id FROM "Camera" WHERE id = ${observationInput.cameraId} FOR UPDATE`;
    const camera = await tx.camera.findFirst({
      where: {
        id: observationInput.cameraId,
        beachId: observationInput.beachId
      }
    });

    if (!camera) {
      notFound("Câmara não encontrada para a praia indicada");
    }

    const now = new Date();
    const issues = visionPublicationIssues(camera, observationInput, now);
    if (issues.length) badRequest(issues.join(" "));
    const observedAt = observationInput.observedAt ?? now;
    const domainSourceType = mapMLConfidenceToSourceType(
      observationInput.confidence
    );
    const confidenceLevel = mapMLConfidenceToLevel(observationInput.confidence);
    const source = await findOrCreateSource(
      domainSourceType,
      `camera:${observationInput.cameraId}:ml`, undefined, tx
    );
    const report = await tx.flagReport.create({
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
    const mlObservation = await tx.mLObservation.create({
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
    const recalculated = await calculateAndPersistBeachState(tx, observationInput.beachId, now);

    return {
      observation: mlObservation,
      report,
      sourceType: domainSourceType,
      state: recalculated.state
    };
  });
}

export const ACCEPTED_PHOTO_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp"
] as const;

export const MAX_PHOTO_FILE_SIZE_BYTES = 8 * 1024 * 1024;

export type AcceptedPhotoMimeType = (typeof ACCEPTED_PHOTO_MIME_TYPES)[number];

export interface PhotoFileMetadataInput {
  mimeType: string;
  fileSizeBytes: number;
}

export interface EvidenceTrustInput extends PhotoFileMetadataInput {
  submittedAtServer: Date;
  capturedAtClient?: Date | null;
  fileLastModifiedAt?: Date | null;
  distanceToBeachMeters?: number | null;
  locationAccuracyMeters?: number | null;
  duplicateDetected?: boolean;
}

export interface PhotoValidationResult {
  valid: boolean;
  reasons: string[];
}

export function validatePhotoFileMetadata(
  input: PhotoFileMetadataInput
): PhotoValidationResult {
  const reasons: string[] = [];

  if (!ACCEPTED_PHOTO_MIME_TYPES.includes(input.mimeType as AcceptedPhotoMimeType)) {
    reasons.push("Tipo de imagem não suportado.");
  }

  if (input.fileSizeBytes <= 0) {
    reasons.push("O ficheiro está vazio.");
  }

  if (input.fileSizeBytes > MAX_PHOTO_FILE_SIZE_BYTES) {
    reasons.push("O ficheiro excede o limite de 8 MB.");
  }

  return {
    valid: reasons.length === 0,
    reasons
  };
}

export function calculateEvidenceTrustScore(input: EvidenceTrustInput): number {
  let score = 0.4;
  const photoDate = input.capturedAtClient ?? input.fileLastModifiedAt ?? null;
  const validation = validatePhotoFileMetadata(input);

  if (photoDate) {
    const ageInMinutes = Math.max(
      0,
      (input.submittedAtServer.getTime() - photoDate.getTime()) / 60_000
    );

    if (ageInMinutes <= 5) {
      score += 0.2;
    }

    if (ageInMinutes > 120) {
      score -= 0.3;
    }
  }

  if (
    input.distanceToBeachMeters !== null &&
    input.distanceToBeachMeters !== undefined &&
    input.distanceToBeachMeters <= 500
  ) {
    score += 0.2;
  }

  if (
    input.locationAccuracyMeters !== null &&
    input.locationAccuracyMeters !== undefined &&
    input.locationAccuracyMeters <= 100
  ) {
    score += 0.1;
  }

  if (validation.valid) {
    score += 0.1;
  }

  if (input.duplicateDetected) {
    score -= 0.3;
  }

  return clamp(score, 0, 1);
}

export function mapEvidenceTrustToReportConfidenceMultiplier(
  evidenceTrustScore: number,
  validationStatus: string,
  duplicateDetected: boolean
): number {
  if (validationStatus === "rejected") {
    return 1;
  }

  if (duplicateDetected) {
    return 1 + Math.min(evidenceTrustScore, 0.25) * 0.2;
  }

  return 1 + evidenceTrustScore * 0.25;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value * 1000) / 1000));
}

export const CAMERA_SNAPSHOT_MAX_BYTES = 8 * 1024 * 1024;

export const CAMERA_SNAPSHOT_ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp"
] as const;

export type CameraSnapshotMimeType =
  (typeof CAMERA_SNAPSHOT_ALLOWED_MIME_TYPES)[number];

export interface CameraSnapshotFileMetadata {
  mimeType: string;
  fileSizeBytes: number;
}

export interface CameraSnapshotValidationResult {
  valid: boolean;
  reason?: string;
}

export function validateCameraSnapshotFileMetadata({
  mimeType,
  fileSizeBytes
}: CameraSnapshotFileMetadata): CameraSnapshotValidationResult {
  if (
    !CAMERA_SNAPSHOT_ALLOWED_MIME_TYPES.includes(
      mimeType as CameraSnapshotMimeType
    )
  ) {
    return {
      valid: false,
      reason: "A imagem tem de ser JPEG, PNG ou WebP."
    };
  }

  if (fileSizeBytes <= 0) {
    return {
      valid: false,
      reason: "O ficheiro de snapshot está vazio."
    };
  }

  if (fileSizeBytes > CAMERA_SNAPSHOT_MAX_BYTES) {
    return {
      valid: false,
      reason: "O snapshot não pode exceder 8 MB."
    };
  }

  return { valid: true };
}

export function assertCameraCanCapture(camera: {
  isActive: boolean;
  snapshotUrl: string | null;
}) {
  if (!camera.isActive) {
    throw new Error("A câmara está inativa.");
  }

  if (!camera.snapshotUrl) {
    throw new Error("A câmara não tem snapshotUrl configurada.");
  }
}

export function mapUsabilityStatusToIsUsable(
  usabilityStatus: "pending" | "usable" | "unusable"
) {
  if (usabilityStatus === "usable") {
    return true;
  }

  if (usabilityStatus === "unusable") {
    return false;
  }

  return null;
}

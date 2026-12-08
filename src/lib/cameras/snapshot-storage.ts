import { createHash } from "node:crypto";
import { validateCameraSnapshotFileMetadata } from "@/domain/cameras/snapshot";
import { storePrivatePhoto } from "@/lib/evidence/private-storage";

export async function storeCameraSnapshotBytes({ bytes, mimeType }: { bytes: Buffer; mimeType: string }) {
  const result = await storePrivatePhoto(bytes, mimeType, "camera-snapshots");
  return { ...result, validation: { valid: result.validation.valid, reason: result.validation.reasons.join(" ") || undefined } };
}

export async function storeCameraSnapshotFile(file: File) {
  const validation = validateCameraSnapshotFileMetadata({ mimeType: file.type, fileSizeBytes: file.size });
  if (!validation.valid) return { fileUrl: "", imageHash: "", mimeType: file.type, fileSizeBytes: file.size, validation };
  return storeCameraSnapshotBytes({ bytes: Buffer.from(await file.arrayBuffer()), mimeType: file.type });
}

export function calculateCameraSnapshotHash(bytes: Buffer) {
  return createHash("sha256").update(bytes).digest("hex");
}

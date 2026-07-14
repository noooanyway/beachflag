import { createHash, randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  validateCameraSnapshotFileMetadata,
  type CameraSnapshotValidationResult
} from "@/domain/cameras/snapshot";

const CAMERA_SNAPSHOT_UPLOAD_DIR = path.join(
  process.cwd(),
  "public",
  "uploads",
  "camera-snapshots"
);

const MIME_TYPE_EXTENSIONS: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp"
};

export interface StoredCameraSnapshot {
  fileUrl: string;
  imageHash: string;
  mimeType: string;
  fileSizeBytes: number;
  validation: CameraSnapshotValidationResult;
}

export async function storeCameraSnapshotBytes({
  bytes,
  mimeType
}: {
  bytes: Buffer;
  mimeType: string;
}): Promise<StoredCameraSnapshot> {
  const validation = validateCameraSnapshotFileMetadata({
    mimeType,
    fileSizeBytes: bytes.byteLength
  });

  if (!validation.valid) {
    return {
      fileUrl: "",
      imageHash: "",
      mimeType,
      fileSizeBytes: bytes.byteLength,
      validation
    };
  }

  await mkdir(CAMERA_SNAPSHOT_UPLOAD_DIR, { recursive: true });

  const imageHash = createHash("sha256").update(bytes).digest("hex");
  const extension = MIME_TYPE_EXTENSIONS[mimeType] ?? ".img";
  const fileName = `${new Date().toISOString().replace(/[:.]/g, "-")}-${randomUUID()}${extension}`;
  const filePath = path.join(CAMERA_SNAPSHOT_UPLOAD_DIR, fileName);

  await writeFile(filePath, bytes);

  return {
    fileUrl: `/uploads/camera-snapshots/${fileName}`,
    imageHash,
    mimeType,
    fileSizeBytes: bytes.byteLength,
    validation
  };
}

export async function storeCameraSnapshotFile(file: File) {
  return storeCameraSnapshotBytes({
    bytes: Buffer.from(await file.arrayBuffer()),
    mimeType: file.type
  });
}

export function calculateCameraSnapshotHash(bytes: Buffer) {
  return createHash("sha256").update(bytes).digest("hex");
}

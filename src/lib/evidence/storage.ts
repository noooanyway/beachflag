import { createHash, randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  validatePhotoFileMetadata,
  type PhotoValidationResult
} from "@/domain/evidence/evidenceTrust";

const EVIDENCE_UPLOAD_DIR = path.join(
  process.cwd(),
  "public",
  "uploads",
  "evidence"
);

const MIME_TYPE_EXTENSIONS: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp"
};

export interface StoredPhotoUpload {
  fileUrl: string;
  imageHash: string;
  originalFileName: string;
  mimeType: string;
  fileSizeBytes: number;
  validation: PhotoValidationResult;
}

export async function storeEvidencePhoto(file: File): Promise<StoredPhotoUpload> {
  const mimeType = file.type;
  const validation = validatePhotoFileMetadata({
    mimeType,
    fileSizeBytes: file.size
  });

  if (!validation.valid) {
    return {
      fileUrl: "",
      imageHash: "",
      originalFileName: file.name,
      mimeType,
      fileSizeBytes: file.size,
      validation
    };
  }

  const bytes = Buffer.from(await file.arrayBuffer());

  await mkdir(EVIDENCE_UPLOAD_DIR, { recursive: true });

  const imageHash = createHash("sha256").update(bytes).digest("hex");
  const extension = MIME_TYPE_EXTENSIONS[mimeType] ?? ".img";
  const fileName = `${new Date().toISOString().replace(/[:.]/g, "-")}-${randomUUID()}${extension}`;
  const filePath = path.join(EVIDENCE_UPLOAD_DIR, fileName);

  await writeFile(filePath, bytes);

  return {
    fileUrl: `/uploads/evidence/${fileName}`,
    imageHash,
    originalFileName: file.name,
    mimeType,
    fileSizeBytes: bytes.byteLength,
    validation
  };
}

import { validatePhotoFileMetadata, type PhotoValidationResult } from "@/domain/evidence/evidenceTrust";
import { storePrivatePhoto } from "./private-storage";

export interface StoredPhotoUpload {
  fileUrl: string;
  imageHash: string;
  originalFileName: string;
  mimeType: string;
  fileSizeBytes: number;
  validation: PhotoValidationResult;
}

export async function storeEvidencePhoto(file: File): Promise<StoredPhotoUpload> {
  const validation = validatePhotoFileMetadata({ mimeType: file.type, fileSizeBytes: file.size });
  if (!validation.valid) return {
    fileUrl: "", imageHash: "", originalFileName: file.name,
    mimeType: file.type, fileSizeBytes: file.size, validation
  };
  return { ...await storePrivatePhoto(Buffer.from(await file.arrayBuffer()), file.type, "evidence"), originalFileName: file.name };
}

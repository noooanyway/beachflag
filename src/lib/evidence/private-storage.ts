import { createHash, randomUUID } from "node:crypto";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { validatePhotoFileMetadata } from "@/domain/evidence/evidenceTrust";

export type MediaKind = "evidence" | "camera-snapshots";
export const PRIVATE_FILE_PATTERN = /^[a-f0-9-]{36}\.jpg$/;
export function privateUploadDirectory(kind: MediaKind) {
  // Private data is provided at runtime, never copied into the application bundle.
  const root = path.resolve(/* turbopackIgnore: true */ process.cwd(), process.env.PRIVATE_UPLOAD_DIR || ".local/uploads");
  const publicRoot = path.resolve("public");
  const relative = path.relative(publicRoot, root);
  if (!relative || (!relative.startsWith(".." + path.sep) && relative !== ".." && !path.isAbsolute(relative))) {
    throw new Error("PRIVATE_UPLOAD_DIR tem de ficar fora da pasta public.");
  }
  return path.join(root, kind);
}

export async function normalizePhoto(bytes: Buffer, mimeType: string) {
  const validation = validatePhotoFileMetadata({ mimeType, fileSizeBytes: bytes.length });
  if (!validation.valid) return { validation, bytes: Buffer.alloc(0) };
  try {
    const image = sharp(bytes, { limitInputPixels: 25_000_000, failOn: "warning" });
    const metadata = await image.metadata();
    const expected = { "image/jpeg": "jpeg", "image/png": "png", "image/webp": "webp" }[mimeType];
    if (metadata.format !== expected || (metadata.pages ?? 1) !== 1) throw new Error("Formato inválido.");
    // Re-encode decoded pixels, removing EXIF, GPS and appended payloads.
    const normalized = await image.rotate().resize({ width: 4096, height: 4096, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" }).jpeg({ quality: 88 }).toBuffer();
    if (!validatePhotoFileMetadata({ mimeType: "image/jpeg", fileSizeBytes: normalized.length }).valid) {
      throw new Error("Imagem normalizada demasiado grande.");
    }
    return { validation, bytes: normalized };
  } catch {
    return { validation: { valid: false, reasons: ["Imagem inválida, danificada, animada ou com dimensões excessivas."] }, bytes: Buffer.alloc(0) };
  }
}

export async function storePrivatePhoto(bytes: Buffer, mimeType: string, kind: MediaKind) {
  const normalized = await normalizePhoto(bytes, mimeType);
  if (!normalized.validation.valid) return {
    fileUrl: "", imageHash: "", mimeType, fileSizeBytes: bytes.length, validation: normalized.validation
  };
  const directory = privateUploadDirectory(kind);
  await mkdir(directory, { recursive: true });
  const fileName = `${randomUUID()}.jpg`;
  await writeFile(path.join(directory, fileName), normalized.bytes, { flag: "wx", mode: 0o600 });
  return {
    fileUrl: `/api/media/${kind}/${fileName}`,
    imageHash: createHash("sha256").update(normalized.bytes).digest("hex"),
    mimeType: "image/jpeg", fileSizeBytes: normalized.bytes.length, validation: normalized.validation
  };
}

export function mediaRetentionCutoff(now = new Date()) {
  const configured = Number(process.env.UPLOAD_RETENTION_DAYS ?? 30);
  const days = Number.isFinite(configured) && configured >= 1 && configured <= 365 ? configured : 30;
  return new Date(now.getTime() - days * 86_400_000);
}

export async function removePreparedPhoto(fileUrl: string) {
  const prefix = "/api/media/evidence/";
  const name = fileUrl.slice(prefix.length);
  if (!fileUrl.startsWith(prefix) || !PRIVATE_FILE_PATTERN.test(name)) throw new Error("Ficheiro temporário inválido.");
  try { await unlink(path.join(privateUploadDirectory("evidence"), name)); }
  catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
}

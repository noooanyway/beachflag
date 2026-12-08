import "dotenv/config";
import { copyFile, mkdir, readdir, readFile, stat, unlink } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { prisma } from "../src/lib/db/prisma";
import { mediaRetentionCutoff, PRIVATE_FILE_PATTERN, privateUploadDirectory, storePrivatePhoto, type MediaKind } from "../src/lib/evidence/private-storage";

const apply = process.argv.includes("--apply");
const cutoff = mediaRetentionCutoff();
let migrated = 0, quarantined = 0, removed = 0;
async function files(directory: string) {
  try { return await readdir(directory, { withFileTypes: true }); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return []; throw error; }
}
try {
  for (const kind of ["evidence", "camera-snapshots"] as MediaKind[]) {
    const publicDirectory = path.resolve("public", "uploads", kind);
    const privateDirectory = privateUploadDirectory(kind);
    const quarantine = path.join(privateDirectory, "legacy");
    for (const entry of await files(publicDirectory)) {
      if (!entry.isFile() || entry.name === ".gitkeep") continue;
      const source = path.resolve(publicDirectory, entry.name);
      if (path.dirname(source) !== publicDirectory) throw new Error("Caminho antigo inválido.");
      const oldUrl = `/uploads/${kind}/${entry.name}`;
      const photo = kind === "evidence" ? await prisma.photoEvidence.findFirst({ where: { fileUrl: oldUrl } }) : null;
      const snapshot = kind === "camera-snapshots" ? await prisma.cameraSnapshot.findFirst({ where: { imageUrl: oldUrl } }) : null;
      if (!apply) { if (photo || snapshot) migrated++; else quarantined++; continue; }
      // Preserve the original privately before removing its public copy.
      await mkdir(quarantine, { recursive: true });
      await copyFile(source, path.join(quarantine, `${randomUUID()}.bin`));
      const bytes = await readFile(source);
      const stored = photo || snapshot ? await storePrivatePhoto(bytes, (photo?.mimeType ?? snapshot?.mimeType) || "", kind) : null;
      if (photo) {
        await prisma.$transaction(async (tx) => {
          await tx.photoEvidence.update({ where: { id: photo.id }, data: {
            fileUrl: stored?.fileUrl || "", ...(stored?.validation.valid ? {
              mimeType: stored.mimeType, fileSizeBytes: stored.fileSizeBytes, imageHash: stored.imageHash
            } : { validationStatus: "rejected", rejectionReason: "Ficheiro antigo inválido durante a migração privada." })
          } });
          await tx.flagReport.update({ where: { id: photo.flagReportId }, data: { evidencePhotoUrl: stored?.fileUrl || null } });
          await tx.flagState.updateMany({ where: { beachId: photo.beachId }, data: { validUntil: new Date(0) } });
          await tx.moderationEvent.create({ data: {
            beachId: photo.beachId, reportId: photo.flagReportId, action: "report_reviewed",
            notes: "Ficheiro antigo transferido para armazenamento privado pelo sistema.",
            metadata: { photoEvidenceId: photo.id, imageValid: stored?.validation.valid ?? false }
          } });
        });
      } else if (snapshot) {
        await prisma.cameraSnapshot.update({ where: { id: snapshot.id }, data: {
          imageUrl: stored?.fileUrl || "", ...(stored?.validation.valid ? {
            mimeType: stored.mimeType, fileSizeBytes: stored.fileSizeBytes, imageHash: stored.imageHash
          } : { usabilityStatus: "unusable", notes: "Ficheiro antigo inválido." })
        } });
      }
      await unlink(source);
      if (stored?.validation.valid) migrated++; else quarantined++;
    }
    for (const entry of await files(privateDirectory)) {
      if (!entry.isFile() || !PRIVATE_FILE_PATTERN.test(entry.name)) continue;
      const filePath = path.join(privateDirectory, entry.name);
      const url = `/api/media/${kind}/${entry.name}`;
      const reference = kind === "evidence"
        ? await prisma.photoEvidence.findFirst({ where: { fileUrl: url }, select: { createdAt: true } })
        : await prisma.cameraSnapshot.findFirst({ where: { imageUrl: url }, select: { createdAt: true } });
      const expired = reference ? reference.createdAt < cutoff
        : (await stat(filePath)).mtimeMs < Date.now() - 86_400_000;
      if (expired) { if (apply) await unlink(filePath); removed++; }
    }
    for (const entry of await files(quarantine)) {
      if (!entry.isFile() || !/^[a-f0-9-]{36}\.bin$/.test(entry.name)) continue;
      const filePath = path.join(quarantine, entry.name);
      if ((await stat(filePath)).mtime < cutoff) { if (apply) await unlink(filePath); removed++; }
    }
  }
  const mailDirectory = path.resolve(".local/mail");
  for (const entry of await files(mailDirectory)) {
    if (!entry.isFile() || !/^\d+-[a-f0-9-]{36}\.json$/.test(entry.name)) continue;
    const filePath = path.join(mailDirectory, entry.name);
    if ((await stat(filePath)).mtimeMs < Date.now() - 2 * 86_400_000) {
      if (apply) await unlink(filePath);
      removed++;
    }
  }
  if (apply) {
    await prisma.accountToken.deleteMany({ where: { expiresAt: { lt: cutoff } } });
    await prisma.authSession.deleteMany({ where: { expiresAt: { lt: new Date(Date.now() - 86_400_000) } } });
  }
  console.log(JSON.stringify({ mode: apply ? "aplicado" : "simulação", migrated, quarantined, removed }));
} finally { await prisma.$disconnect(); }

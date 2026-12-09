import { readFile } from "node:fs/promises";
import path from "node:path";
import { getCurrentSessionFromRequest } from "@/lib/admin/auth";
import { canAccessAdmin } from "@/domain/auth/roles";
import { handleApiError, notFound, unauthorized } from "@/lib/api/errors";
import { prisma } from "@/lib/db/prisma";
import { mediaRetentionCutoff, PRIVATE_FILE_PATTERN, privateUploadDirectory } from "@/lib/evidence/private-storage";

export const runtime = "nodejs";
export async function GET(request: Request, context: { params: Promise<{ kind: string; file: string }> }) {
  try {
    const session = await getCurrentSessionFromRequest(request, { allowLocalAdmin: true });
    if (!session || session.user.status !== "active") unauthorized("Inicia sessão para consultar esta imagem.");
    const { kind, file } = await context.params;
    if ((kind !== "evidence" && kind !== "camera-snapshots") || !PRIVATE_FILE_PATTERN.test(file)) notFound();
    const fileUrl = `/api/media/${kind}/${file}`;
    const moderator = canAccessAdmin(session.user.role);
    const cutoff = mediaRetentionCutoff();
    if (kind === "evidence") {
      const evidence = await prisma.photoEvidence.findFirst({ where: {
        fileUrl, createdAt: { gte: cutoff },
        ...(moderator ? {} : { flagReport: { userId: session.user.id } })
      }, select: { id: true } });
      if (!evidence) notFound();
    } else {
      if (!moderator || !await prisma.cameraSnapshot.findFirst({ where: {
        imageUrl: fileUrl, createdAt: { gte: cutoff }
      }, select: { id: true } })) notFound();
    }
    let bytes: Buffer;
    try { bytes = await readFile(path.join(privateUploadDirectory(kind), file)); }
    catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") notFound("Imagem indisponível."); throw error; }
    return new Response(new Uint8Array(bytes), { headers: {
      "Content-Type": "image/jpeg", "Content-Length": String(bytes.length),
      "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
      "Content-Disposition": 'inline; filename="observacao.jpg"', "Cross-Origin-Resource-Policy": "same-origin"
    } });
  } catch (error) { return handleApiError(error); }
}

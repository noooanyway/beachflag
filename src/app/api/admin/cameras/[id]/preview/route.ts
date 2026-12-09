import { NextResponse } from "next/server";
import { requireAdminRequest } from "@/lib/admin/guard";
import { handleApiError, notFound } from "@/lib/api/errors";
import { resolveCameraFeed } from "@/lib/cameras/feed-resolver";
import { prisma } from "@/lib/db/prisma";
import { enforceRateLimit } from "@/lib/api/rate-limit";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireAdminRequest(request, { requireAdmin: true });
    await enforceRateLimit("cameraPreview", session.user.id);
    const { id } = await context.params;
    const camera = await prisma.camera.findUnique({ where: { id }, select: { streamUrl: true, snapshotUrl: true, sourcePageUrl: true, usagePermission: true } });
    if (!camera) notFound("Câmara não encontrada.");
    return NextResponse.json({ feed: await resolveCameraFeed(camera) }, { headers: { "Cache-Control": "no-store, private" } });
  } catch (error) { return handleApiError(error); }
}

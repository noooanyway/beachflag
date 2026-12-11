import { NextResponse } from "next/server";
import { canPlayPublicCamera } from "@/domain/cameras/public";
import { resolveBeachId } from "@/lib/db/beaches";
import { prisma } from "@/lib/db/prisma";
import { handleApiError, notFound } from "@/lib/api/errors";
import { enforceRateLimit, requestNetwork } from "@/lib/api/rate-limit";
import { resolveCameraFeed } from "@/lib/cameras/feed-resolver";

export async function GET(request: Request, context: { params: Promise<{ id: string; cameraId: string }> }) {
  try {
    const { id, cameraId } = await context.params;
    const beachId = await resolveBeachId(id);
    const camera = await prisma.camera.findFirst({ where: { id: cameraId, beachId } });
    if (!camera || !canPlayPublicCamera(camera)) notFound("Leitor público indisponível para esta câmara.");
    await enforceRateLimit("cameraPreview", `public:${requestNetwork(request)}`);
    return NextResponse.json({ feed: await resolveCameraFeed(camera) }, { headers: { "Cache-Control": "no-store, private" } });
  } catch (error) { return handleApiError(error); }
}

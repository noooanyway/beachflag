import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminRequest } from "@/lib/admin/guard";
import { badRequest, forbidden, handleApiError, notFound } from "@/lib/api/errors";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { resolveCameraFeed } from "@/lib/cameras/feed-resolver";
import { canonicalCameraUrl, cameraDiscoverySchema } from "@/domain/cameras/discovery";
import manifest from "@/data/camera-sources.json";
import { prisma } from "@/lib/db/prisma";

const sources = cameraDiscoverySchema.parse(manifest).sources;
const input = z.object({ sourcePageUrl: z.string().url().max(2048) }).strict();

// Resolve catalogue entries only: the client cannot supply an arbitrary URL or
// bypass an existing camera's permission by opening its discovery entry.
export async function POST(request: Request) {
  try {
    const session = await requireAdminRequest(request, { requireAdmin: true });
    await enforceRateLimit("cameraPreview", session.user.id);
    const body = await request.json().catch(() => badRequest("Pedido JSON inválido."));
    const { sourcePageUrl } = input.parse(body);
    const source = sources.find((entry) => entry.sourcePageUrl === sourcePageUrl);
    if (!source) notFound("Fonte não encontrada no catálogo de câmaras.");
    const canonical = canonicalCameraUrl(source.sourcePageUrl);
    const cameras = await prisma.camera.findMany({
      where: { sourcePageUrl: { in: [canonical, `${canonical}/`] } },
      select: { streamUrl: true, snapshotUrl: true, sourcePageUrl: true, usagePermission: true },
    });
    if (cameras.some((camera) => camera.usagePermission === "denied")) forbidden("Esta fonte está marcada como utilização não autorizada.");
    const camera = cameras[0] ?? { streamUrl: null, snapshotUrl: null, sourcePageUrl: source.sourcePageUrl, usagePermission: "unknown" };
    return NextResponse.json({ feed: await resolveCameraFeed(camera) }, { headers: { "Cache-Control": "no-store, private" } });
  } catch (error) { return handleApiError(error); }
}

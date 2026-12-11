import { PUBLIC_BEACH_WHERE } from "@/domain/beaches/visibility";
import type { PrismaClient } from "@prisma/client";
import { cameraDiscoverySchema, canonicalCameraUrl, discoveryNotes, matchCameraBeach, suggestCameraBeaches } from "../../domain/cameras/discovery";

export async function importDiscoveredCameras(prisma: PrismaClient, input: unknown, apply = false) {
  const data = cameraDiscoverySchema.parse(input);
  const beaches = await prisma.beach.findMany({ where: PUBLIC_BEACH_WHERE });
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(68124019)`;
    const cameras = await tx.camera.findMany({ select: { id: true, sourcePageUrl: true, beachId: true } });
    const known = new Set(cameras.flatMap((camera) => camera.sourcePageUrl ? [canonicalCameraUrl(camera.sourcePageUrl)] : []));
    const rows = [];
    for (const source of data.sources) {
      const beach = matchCameraBeach(source, beaches);
      const exists = known.has(canonicalCameraUrl(source.sourcePageUrl));
      if (apply && beach && !exists) {
        const camera = await tx.camera.create({ data: {
          beachId: beach.id, name: source.name, provider: source.provider, sourcePageUrl: source.sourcePageUrl,
          isActive: false, catalogueStatus: "candidate", flagVisibility: "unknown", usagePermission: "unknown",
          notes: discoveryNotes(source, data.discoveredAt),
        } });
        await tx.moderationEvent.create({ data: { beachId: beach.id, action: "camera_created",
          notes: "Candidata importada do catálogo público; revisão pendente.",
          metadata: { cameraId: camera.id, origin: "camera_catalogue_import", sourcePageUrl: source.sourcePageUrl, discoveredAt: data.discoveredAt } } });
        known.add(canonicalCameraUrl(source.sourcePageUrl));
        cameras.push({ id: camera.id, sourcePageUrl: source.sourcePageUrl, beachId: beach.id });
      }
      rows.push({ ...source, beachId: beach?.id ?? null, beachName: beach?.name ?? null,
        result: exists ? "existing" : beach ? "matched" : "review_required",
        suggestions: beach ? [] : suggestCameraBeaches(source, beaches).slice(0, 5).map(({ beach, distance }) =>
          ({ id: beach.id, name: beach.name, municipality: beach.municipality, distanceMetres: distance === null ? null : Math.round(distance) })) });
    }
    return { discoveredAt: data.discoveredAt, applied: apply, totalBeaches: beaches.length,
      coveredBeaches: new Set(cameras.map((camera) => camera.beachId)).size, rows };
  }, { timeout: 120_000 });
}

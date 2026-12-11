import { PUBLIC_BEACH_WHERE } from "@/domain/beaches/visibility";
import manifest from "@/data/camera-sources.json";
import { cameraDiscoverySchema, canonicalCameraUrl, matchCameraBeach, normalizeCameraName, suggestCameraBeaches } from "@/domain/cameras/discovery";
import { prisma } from "./prisma";

export const cameraDiscovery = cameraDiscoverySchema.parse(manifest);

export async function getCameraDiscoveryCatalogue() {
  const [beaches, cameras] = await Promise.all([
    prisma.beach.findMany({ where: PUBLIC_BEACH_WHERE, select: { id: true, name: true, municipality: true, latitude: true, longitude: true } }),
    prisma.camera.findMany({ select: { id: true, sourcePageUrl: true, beachId: true, catalogueStatus: true } }),
  ]);
  const known = new Map(cameras.flatMap((camera) => camera.sourcePageUrl ? [[canonicalCameraUrl(camera.sourcePageUrl), camera] as const] : []));
  const rows = cameraDiscovery.sources.map((source) => ({
    source,
    existing: known.get(canonicalCameraUrl(source.sourcePageUrl)),
    match: matchCameraBeach(source, beaches),
    suggestions: suggestCameraBeaches(source, beaches).slice(0, 3),
    search: normalizeCameraName(`${source.name} ${source.provider} ${source.region}`),
  }));
  const activeIds = new Set(beaches.map((beach) => beach.id));
  return { rows, totalBeaches: beaches.length,
    coveredBeaches: new Set(cameras.filter((c) => activeIds.has(c.beachId)).map((c) => c.beachId)).size,
    validatedBeaches: new Set(cameras.filter((c) => c.catalogueStatus === "validated" && activeIds.has(c.beachId)).map((c) => c.beachId)).size,
  };
}

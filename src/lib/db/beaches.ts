import { createBeachSchema } from "@/domain/flags/validation";
import { notFound } from "@/lib/api/errors";
import { slugify } from "@/lib/slug";
import { prisma } from "./prisma";
import { getOrCalculateBeachState } from "./flag-state";
import { mapInBatches } from "./batches";

export async function listBeaches() {
  const beaches = await prisma.beach.findMany({
    include: { flagState: true },
    orderBy: { name: "asc" }
  });

  return mapInBatches(beaches, async (beach) => ({
    id: beach.id,
    name: beach.name,
    slug: beach.slug,
    officialCode: beach.officialCode,
    municipality: beach.municipality,
    country: beach.country,
    latitude: beach.latitude,
    longitude: beach.longitude,
    hasLifeguard: beach.hasLifeguard,
    isActive: beach.isActive,
    currentState: await getOrCalculateBeachState(beach.id, beach.flagState)
  }));
}

export async function createBeach(input: unknown) {
  const beach = createBeachSchema.parse(input);
  const createdBeach = await prisma.beach.create({
    data: {
      ...beach,
      slug: slugify(beach.name)
    }
  });

  return createdBeach;
}

export async function getBeachDetail(idOrSlug: string) {
  const beach = await prisma.beach.findFirst({
    where: {
      OR: [{ id: idOrSlug }, { slug: idOrSlug }]
    },
    include: {
      flagState: true,
      cameras: {
        where: { isActive: true, catalogueStatus: "validated" },
        orderBy: { name: "asc" }
      }
    }
  });

  if (!beach) {
    notFound("Praia não encontrada");
  }

  return {
    id: beach.id,
    name: beach.name,
    slug: beach.slug,
    municipality: beach.municipality,
    country: beach.country,
    latitude: beach.latitude,
    longitude: beach.longitude,
    hasLifeguard: beach.hasLifeguard,
    isActive: beach.isActive,
    currentState: await getOrCalculateBeachState(beach.id, beach.flagState),
    cameras: beach.cameras.map((camera) => ({
      id: camera.id,
      name: camera.name,
      provider: camera.provider,
      streamUrl: camera.streamUrl,
      stillImageUrl: camera.stillImageUrl,
      isActive: camera.isActive
    }))
  };
}

export async function resolveBeachId(idOrSlug: string): Promise<string> {
  const beach = await prisma.beach.findFirst({
    where: {
      OR: [{ id: idOrSlug }, { slug: idOrSlug }]
    },
    select: { id: true }
  });

  if (!beach) {
    notFound("Praia não encontrada");
  }

  return beach.id;
}

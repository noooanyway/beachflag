import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api/errors";
import { prisma } from "@/lib/db/prisma";
import { resolveBeachId } from "@/lib/db/beaches";
import { getBeachConditions } from "@/lib/conditions/open-meteo";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const id = await resolveBeachId((await context.params).id);
    const beach = await prisma.beach.findUniqueOrThrow({ where: { id }, select: { latitude: true, longitude: true } });
    return NextResponse.json({ conditions: await getBeachConditions(beach.latitude, beach.longitude) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return handleApiError(error); }
}

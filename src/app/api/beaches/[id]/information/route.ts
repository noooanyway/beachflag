import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api/errors";
import { resolveBeachId } from "@/lib/db/beaches";
import { prisma } from "@/lib/db/prisma";
import { getOfficialBeachInformation } from "@/lib/conditions/official";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const id = await resolveBeachId((await context.params).id);
    const beach = await prisma.beach.findUniqueOrThrow({ where: { id }, select: { officialCode: true, municipality: true, latitude: true, longitude: true } });
    return NextResponse.json({ information: await getOfficialBeachInformation(beach) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return handleApiError(error); }
}

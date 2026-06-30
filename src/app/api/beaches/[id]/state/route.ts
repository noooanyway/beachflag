import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api/errors";
import { resolveBeachId } from "@/lib/db/beaches";
import { getOrCalculateBeachState } from "@/lib/db/flag-state";

interface RouteContext {
  params: Promise<{
    id: string;
  }>;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const beachId = await resolveBeachId(id);
    const state = await getOrCalculateBeachState(beachId);

    return NextResponse.json({ state });
  } catch (error) {
    return handleApiError(error);
  }
}

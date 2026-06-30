import { NextResponse } from "next/server";
import { recalculateBeachStateSchema } from "@/domain/flags/validation";
import { handleApiError } from "@/lib/api/errors";
import { resolveBeachId } from "@/lib/db/beaches";
import { recalculateBeachState } from "@/lib/db/flag-state";

interface RouteContext {
  params: Promise<{
    id: string;
  }>;
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const beachId = await resolveBeachId(id);
    const rawBody = await readOptionalJson(request);
    const input = recalculateBeachStateSchema.parse(rawBody ?? {});
    const result = await recalculateBeachState(beachId, { now: input.now });

    return NextResponse.json({ state: result.state });
  } catch (error) {
    return handleApiError(error);
  }
}

async function readOptionalJson(request: Request): Promise<unknown> {
  const text = await request.text();

  return text ? JSON.parse(text) : {};
}

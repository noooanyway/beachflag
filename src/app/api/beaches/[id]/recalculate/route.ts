import { NextResponse } from "next/server";
import { requireAdminRequest } from "@/lib/admin/guard";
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
    await requireAdminRequest(request, { requireAdmin: true });
    const { id } = await context.params;
    const beachId = await resolveBeachId(id);
    const result = await recalculateBeachState(beachId);

    return NextResponse.json({ state: result.state });
  } catch (error) {
    return handleApiError(error);
  }
}

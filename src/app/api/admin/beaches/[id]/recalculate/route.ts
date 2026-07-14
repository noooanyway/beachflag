import { NextResponse } from "next/server";
import { requireAdminRequest } from "@/lib/admin/guard";
import { handleApiError } from "@/lib/api/errors";
import { recalculateAdminBeachState } from "@/lib/db/admin";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  try {
    await requireAdminRequest(request, { requireAdmin: true });

    const { id } = await context.params;
    const result = await recalculateAdminBeachState(id);

    return NextResponse.json({ state: result.state });
  } catch (error) {
    return handleApiError(error);
  }
}

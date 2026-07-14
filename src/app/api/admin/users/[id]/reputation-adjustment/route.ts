import { NextResponse } from "next/server";
import { requireAdminRequest } from "@/lib/admin/guard";
import { handleApiError } from "@/lib/api/errors";
import { createManualReputationAdjustment } from "@/lib/db/reputation";

interface AdminUserReputationAdjustmentRouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(
  request: Request,
  context: AdminUserReputationAdjustmentRouteContext
) {
  try {
    const session = await requireAdminRequest(request, { requireAdmin: true });
    const { id } = await context.params;
    const event = await createManualReputationAdjustment(
      id,
      await request.json(),
      session
    );

    return NextResponse.json({ event }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

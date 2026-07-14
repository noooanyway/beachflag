import { NextResponse } from "next/server";
import { requireAdminRequest } from "@/lib/admin/guard";
import { handleApiError } from "@/lib/api/errors";
import { listUserReputationEvents } from "@/lib/db/reputation";

interface AdminUserReputationRouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(
  request: Request,
  context: AdminUserReputationRouteContext
) {
  try {
    await requireAdminRequest(request);
    const { id } = await context.params;

    return NextResponse.json({
      events: await listUserReputationEvents(id, 100)
    });
  } catch (error) {
    return handleApiError(error);
  }
}

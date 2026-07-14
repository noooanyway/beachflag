import { NextResponse } from "next/server";
import { requireAdminRequest } from "@/lib/admin/guard";
import { handleApiError } from "@/lib/api/errors";
import { listUserReportHistory } from "@/lib/db/reputation";

interface AdminUserReportsRouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(
  request: Request,
  context: AdminUserReportsRouteContext
) {
  try {
    await requireAdminRequest(request);
    const { id } = await context.params;

    return NextResponse.json({ reports: await listUserReportHistory(id, 100) });
  } catch (error) {
    return handleApiError(error);
  }
}

import { NextResponse } from "next/server";
import { requireAdminRequest } from "@/lib/admin/guard";
import { handleApiError } from "@/lib/api/errors";
import { getAdminReports } from "@/lib/db/admin";

export async function GET(request: Request) {
  try {
    await requireAdminRequest(request);

    const url = new URL(request.url);
    const reports = await getAdminReports({
      beachId: url.searchParams.get("beachId") ?? undefined,
      color: url.searchParams.get("color") ?? undefined,
      sourceType: url.searchParams.get("sourceType") ?? undefined,
      last24h: url.searchParams.get("last24h") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined
    });

    return NextResponse.json({ reports });
  } catch (error) {
    return handleApiError(error);
  }
}

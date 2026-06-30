import { NextResponse } from "next/server";
import { requireAdminRequest } from "@/lib/admin/guard";
import { handleApiError } from "@/lib/api/errors";
import { listRecentPhotoEvidence } from "@/lib/db/photo-evidence";

export async function GET(request: Request) {
  try {
    await requireAdminRequest(request);

    const url = new URL(request.url);
    const limit = Number(url.searchParams.get("limit") ?? 100);

    return NextResponse.json({
      photoEvidence: await listRecentPhotoEvidence(limit)
    });
  } catch (error) {
    return handleApiError(error);
  }
}

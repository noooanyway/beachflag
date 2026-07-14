import { NextResponse } from "next/server";
import { requireAdminRequest } from "@/lib/admin/guard";
import { handleApiError } from "@/lib/api/errors";
import { captureCameraSnapshot } from "@/lib/db/cameras";

interface CaptureSnapshotRouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(
  request: Request,
  context: CaptureSnapshotRouteContext
) {
  try {
    await requireAdminRequest(request, { requireAdmin: true });
    const { id } = await context.params;
    const snapshot = await captureCameraSnapshot(id);

    return NextResponse.json({ snapshot }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

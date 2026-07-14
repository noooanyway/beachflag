import { NextResponse } from "next/server";
import { requireAdminRequest } from "@/lib/admin/guard";
import { handleApiError } from "@/lib/api/errors";
import { updateCameraSnapshot } from "@/lib/db/cameras";

interface CameraSnapshotRouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(
  request: Request,
  context: CameraSnapshotRouteContext
) {
  try {
    await requireAdminRequest(request);
    const { id } = await context.params;
    const snapshot = await updateCameraSnapshot(id, await request.json());

    return NextResponse.json({ snapshot });
  } catch (error) {
    return handleApiError(error);
  }
}

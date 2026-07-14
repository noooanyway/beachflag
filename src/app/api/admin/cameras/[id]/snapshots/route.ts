import { NextResponse } from "next/server";
import { requireAdminRequest } from "@/lib/admin/guard";
import { handleApiError } from "@/lib/api/errors";
import { listCameraSnapshots } from "@/lib/db/cameras";

interface CameraSnapshotsRouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, context: CameraSnapshotsRouteContext) {
  try {
    await requireAdminRequest(request);
    const { id } = await context.params;

    return NextResponse.json({ snapshots: await listCameraSnapshots(id) });
  } catch (error) {
    return handleApiError(error);
  }
}

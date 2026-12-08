import { NextResponse } from "next/server";
import { requireAdminRequest } from "@/lib/admin/guard";
import { handleApiError } from "@/lib/api/errors";
import { getAdminCameraDetail, updateAdminCamera } from "@/lib/db/cameras";
import { readJsonBody } from "@/lib/api/request-body";

interface CameraRouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, context: CameraRouteContext) {
  try {
    await requireAdminRequest(request);
    const { id } = await context.params;

    return NextResponse.json({ camera: await getAdminCameraDetail(id) });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, context: CameraRouteContext) {
  try {
    const session = await requireAdminRequest(request, { requireAdmin: true });
    const { id } = await context.params;
    const camera = await updateAdminCamera(id, await readJsonBody(request), session.user.id);

    return NextResponse.json({ camera });
  } catch (error) {
    return handleApiError(error);
  }
}

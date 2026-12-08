import { NextResponse } from "next/server";
import { requireAdminRequest } from "@/lib/admin/guard";
import { badRequest, handleApiError } from "@/lib/api/errors";
import { uploadCameraSnapshot } from "@/lib/db/cameras";
import { readFormBody } from "@/lib/api/request-body";
import { enforceRateLimit, requestNetwork } from "@/lib/api/rate-limit";

interface UploadSnapshotRouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(
  request: Request,
  context: UploadSnapshotRouteContext
) {
  try {
    const session = await requireAdminRequest(request, { requireAdmin: true });
    await enforceRateLimit("uploadNetwork", requestNetwork(request));
    await enforceRateLimit("uploadUser", session.user.id);
    const { id } = await context.params;
    const formData = await readFormBody(request);
    const file = formData.get("snapshot");

    if (!(file instanceof File)) {
      badRequest("Seleciona uma imagem para upload.");
    }

    const snapshot = await uploadCameraSnapshot(id, file);

    return NextResponse.json({ snapshot }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

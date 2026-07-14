import { NextResponse } from "next/server";
import { requireAdminRequest } from "@/lib/admin/guard";
import { badRequest, handleApiError } from "@/lib/api/errors";
import { uploadCameraSnapshot } from "@/lib/db/cameras";

interface UploadSnapshotRouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(
  request: Request,
  context: UploadSnapshotRouteContext
) {
  try {
    await requireAdminRequest(request, { requireAdmin: true });
    const { id } = await context.params;
    const formData = await request.formData();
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

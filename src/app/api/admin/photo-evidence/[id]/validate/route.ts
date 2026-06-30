import { NextResponse } from "next/server";
import { requireAdminRequest } from "@/lib/admin/guard";
import { handleApiError } from "@/lib/api/errors";
import { validatePhotoEvidence } from "@/lib/db/photo-evidence";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    await requireAdminRequest(request);

    const { id } = await context.params;

    return NextResponse.json(await validatePhotoEvidence(id));
  } catch (error) {
    return handleApiError(error);
  }
}

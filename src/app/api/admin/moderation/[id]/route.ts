import { NextResponse } from "next/server";
import { requireAdminRequest } from "@/lib/admin/guard";
import { handleApiError } from "@/lib/api/errors";
import { updateModerationQueueItem } from "@/lib/db/moderation-queue";

interface ModerationItemRouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(
  request: Request,
  context: ModerationItemRouteContext
) {
  try {
    const session = await requireAdminRequest(request);
    const { id } = await context.params;
    const item = await updateModerationQueueItem(
      id,
      await request.json(),
      session
    );

    return NextResponse.json({ item });
  } catch (error) {
    return handleApiError(error);
  }
}

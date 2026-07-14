import { NextResponse } from "next/server";
import { requireAdminRequest } from "@/lib/admin/guard";
import { handleApiError } from "@/lib/api/errors";
import { generateModerationQueue } from "@/lib/db/moderation-queue";

export async function POST(request: Request) {
  try {
    await requireAdminRequest(request);

    return NextResponse.json(await generateModerationQueue());
  } catch (error) {
    return handleApiError(error);
  }
}

import { NextResponse } from "next/server";
import { requireAdminRequest } from "@/lib/admin/guard";
import { handleApiError } from "@/lib/api/errors";
import { listAdminConflicts } from "@/lib/db/moderation-queue";

export async function GET(request: Request) {
  try {
    await requireAdminRequest(request);

    return NextResponse.json({ conflicts: await listAdminConflicts() });
  } catch (error) {
    return handleApiError(error);
  }
}

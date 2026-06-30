import { NextResponse } from "next/server";
import { requireAdminRequest } from "@/lib/admin/guard";
import { handleApiError } from "@/lib/api/errors";
import { getAdminSummary } from "@/lib/db/admin";

export async function GET(request: Request) {
  try {
    await requireAdminRequest(request);

    return NextResponse.json({ summary: await getAdminSummary() });
  } catch (error) {
    return handleApiError(error);
  }
}

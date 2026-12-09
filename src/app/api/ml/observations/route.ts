import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api/errors";
import { createMLObservation } from "@/lib/db/ml-observations";
import { requireAdminRequest } from "@/lib/admin/guard";
import { readJsonBody } from "@/lib/api/request-body";
import { enforceRateLimit } from "@/lib/api/rate-limit";

export async function POST(request: Request) {
  try {
    const session = await requireAdminRequest(request, { requireAdmin: true });
    await enforceRateLimit("mlObservation", session.user.id);
    const result = await createMLObservation(await readJsonBody(request));

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

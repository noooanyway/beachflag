import { NextResponse } from "next/server";
import { requireAdminRequest } from "@/lib/admin/guard";
import { updateSourceTrustSchema } from "@/domain/admin/validation";
import { handleApiError } from "@/lib/api/errors";
import { updateSourceTrust } from "@/lib/db/admin";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    await requireAdminRequest(request, { requireAdmin: true });

    const { id } = await context.params;
    const input = updateSourceTrustSchema.parse(await request.json());
    const source = await updateSourceTrust(id, input.trusted);

    return NextResponse.json({ source });
  } catch (error) {
    return handleApiError(error);
  }
}

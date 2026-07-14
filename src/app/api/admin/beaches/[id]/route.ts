import { NextResponse } from "next/server";
import { requireAdminRequest } from "@/lib/admin/guard";
import { handleApiError } from "@/lib/api/errors";
import { updateAdminBeach } from "@/lib/db/admin";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    await requireAdminRequest(request, { requireAdmin: true });

    const { id } = await context.params;
    const beach = await updateAdminBeach(id, await request.json());

    return NextResponse.json({ beach });
  } catch (error) {
    return handleApiError(error);
  }
}

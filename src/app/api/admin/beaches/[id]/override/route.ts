import { NextResponse } from "next/server";
import { requireAdminRequest } from "@/lib/admin/guard";
import { handleApiError } from "@/lib/api/errors";
import { applyAdminOverride, removeAdminOverride } from "@/lib/db/admin";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const session = await requireAdminRequest(request);

    const { id } = await context.params;
    const result = await applyAdminOverride(id, await request.json(), session.user.id);

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const session = await requireAdminRequest(request);

    const { id } = await context.params;
    const result = await removeAdminOverride(id, session.user.id);

    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}

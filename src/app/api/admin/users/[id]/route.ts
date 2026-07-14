import { NextResponse } from "next/server";
import { requireAdminRequest } from "@/lib/admin/guard";
import { handleApiError } from "@/lib/api/errors";
import { getAdminUser, updateAdminUser } from "@/lib/db/admin-users";

interface AdminUserRouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, context: AdminUserRouteContext) {
  try {
    await requireAdminRequest(request, { requireAdmin: true });
    const { id } = await context.params;

    return NextResponse.json({ user: await getAdminUser(id) });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, context: AdminUserRouteContext) {
  try {
    const session = await requireAdminRequest(request, { requireAdmin: true });
    const { id } = await context.params;
    const user = await updateAdminUser(id, await request.json(), session);

    return NextResponse.json({ user });
  } catch (error) {
    return handleApiError(error);
  }
}

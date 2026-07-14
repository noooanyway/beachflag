import { NextResponse } from "next/server";
import { requireAdminRequest } from "@/lib/admin/guard";
import { handleApiError } from "@/lib/api/errors";
import { updateAdminUser } from "@/lib/db/admin-users";

interface AdminUserStatusRouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(
  request: Request,
  context: AdminUserStatusRouteContext
) {
  try {
    const session = await requireAdminRequest(request, { requireAdmin: true });
    const { id } = await context.params;
    const user = await updateAdminUser(id, await request.json(), session);

    return NextResponse.json({ user });
  } catch (error) {
    return handleApiError(error);
  }
}

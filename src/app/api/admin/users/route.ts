import { NextResponse } from "next/server";
import { requireAdminRequest } from "@/lib/admin/guard";
import { handleApiError } from "@/lib/api/errors";
import { listAdminUsers } from "@/lib/db/admin-users";

export async function GET(request: Request) {
  try {
    await requireAdminRequest(request, { requireAdmin: true });
    const url = new URL(request.url);

    return NextResponse.json({
      users: await listAdminUsers({
        query: readOptionalSearchParam(url, "query"),
        role: readOptionalSearchParam(url, "role"),
        status: readOptionalSearchParam(url, "status"),
        limit: url.searchParams.get("limit") ?? undefined
      })
    });
  } catch (error) {
    return handleApiError(error);
  }
}

function readOptionalSearchParam(url: URL, key: string) {
  const value = url.searchParams.get(key);

  return value && value.trim() ? value : undefined;
}

import { NextResponse } from "next/server";
import { requireAdminRequest } from "@/lib/admin/guard";
import { handleApiError } from "@/lib/api/errors";
import { createAdminBeach, getAdminBeaches } from "@/lib/db/admin";

export async function GET(request: Request) {
  try {
    await requireAdminRequest(request, { requireAdmin: true });

    return NextResponse.json({ beaches: await getAdminBeaches() });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    await requireAdminRequest(request, { requireAdmin: true });

    const beach = await createAdminBeach(await request.json());

    return NextResponse.json({ beach }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

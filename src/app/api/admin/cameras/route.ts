import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api/errors";
import { requireAdminRequest } from "@/lib/admin/guard";
import { createAdminCamera, listAdminCameras } from "@/lib/db/cameras";

export async function GET(request: Request) {
  try {
    await requireAdminRequest(request);
    return NextResponse.json({ cameras: await listAdminCameras() });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    await requireAdminRequest(request, { requireAdmin: true });
    const camera = await createAdminCamera(await request.json());

    return NextResponse.json({ camera }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

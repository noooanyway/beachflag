import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api/errors";
import { requireAdminRequest } from "@/lib/admin/guard";
import { createAdminCamera, listAdminCameras } from "@/lib/db/cameras";
import { readJsonBody } from "@/lib/api/request-body";

export async function GET(request: Request) {
  try {
    await requireAdminRequest(request);
    return NextResponse.json({ cameras: await listAdminCameras(Object.fromEntries(new URL(request.url).searchParams)) });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireAdminRequest(request, { requireAdmin: true });
    const camera = await createAdminCamera(await readJsonBody(request), session.user.id);

    return NextResponse.json({ camera }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

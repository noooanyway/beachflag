import { NextResponse } from "next/server";
import { createBeach, listBeaches } from "@/lib/db/beaches";
import { handleApiError } from "@/lib/api/errors";
import { requireAdminRequest } from "@/lib/admin/guard";

export async function GET() {
  try {
    const beaches = await listBeaches();

    return NextResponse.json({ beaches });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    await requireAdminRequest(request, { requireAdmin: true });
    const beach = await createBeach(await request.json());

    return NextResponse.json({ beach }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

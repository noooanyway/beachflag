import { NextResponse } from "next/server";
import { requireAdminRequest } from "@/lib/admin/guard";
import { handleApiError } from "@/lib/api/errors";
import { createAdminBeach, getAdminBeachPage } from "@/lib/db/admin";
import { readJsonBody } from "@/lib/api/request-body";

export async function GET(request: Request) {
  try {
    await requireAdminRequest(request, { requireAdmin: true });

    return NextResponse.json(await getAdminBeachPage(Object.fromEntries(new URL(request.url).searchParams)));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    await requireAdminRequest(request, { requireAdmin: true });

    const beach = await createAdminBeach(await readJsonBody(request));

    return NextResponse.json({ beach }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

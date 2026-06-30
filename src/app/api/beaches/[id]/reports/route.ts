import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api/errors";
import { resolveBeachId } from "@/lib/db/beaches";
import {
  createFlagReportForBeach,
  listRecentReports
} from "@/lib/db/reports";

interface RouteContext {
  params: Promise<{
    id: string;
  }>;
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const beachId = await resolveBeachId(id);
    const url = new URL(request.url);
    const limit = Number(url.searchParams.get("limit") ?? 50);
    const reports = await listRecentReports(beachId, limit);

    return NextResponse.json({ reports });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const beachId = await resolveBeachId(id);
    const result = await createFlagReportForBeach(beachId, await request.json());

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

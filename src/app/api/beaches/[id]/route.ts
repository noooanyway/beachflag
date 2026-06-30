import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api/errors";
import { getBeachDetail } from "@/lib/db/beaches";

interface RouteContext {
  params: Promise<{
    id: string;
  }>;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const beach = await getBeachDetail(id);

    return NextResponse.json({ beach });
  } catch (error) {
    return handleApiError(error);
  }
}

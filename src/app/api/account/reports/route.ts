import { NextResponse } from "next/server";
import { getCurrentSessionFromRequest } from "@/lib/admin/auth";
import { handleApiError, unauthorized } from "@/lib/api/errors";
import { listUserReportHistory } from "@/lib/db/reputation";

export async function GET(request: Request) {
  try {
    const session = await getCurrentSessionFromRequest(request);

    if (!session) {
      unauthorized("É necessário iniciar sessão.");
    }

    return NextResponse.json({
      reports: await listUserReportHistory(session.user.id, 100)
    });
  } catch (error) {
    return handleApiError(error);
  }
}

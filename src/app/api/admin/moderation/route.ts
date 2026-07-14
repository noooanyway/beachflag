import { NextResponse } from "next/server";
import { requireAdminRequest } from "@/lib/admin/guard";
import { handleApiError } from "@/lib/api/errors";
import {
  createModerationQueueItem,
  listModerationQueue
} from "@/lib/db/moderation-queue";

export async function GET(request: Request) {
  try {
    await requireAdminRequest(request);
    const url = new URL(request.url);

    return NextResponse.json({
      items: await listModerationQueue({
        type: readOptional(url, "type"),
        status: readOptional(url, "status") ?? "open",
        priority: readOptional(url, "priority"),
        limit: url.searchParams.get("limit") ?? undefined
      })
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    await requireAdminRequest(request);
    const item = await createModerationQueueItem(await request.json());

    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

function readOptional(url: URL, key: string) {
  const value = url.searchParams.get(key);

  return value && value.trim() ? value : undefined;
}

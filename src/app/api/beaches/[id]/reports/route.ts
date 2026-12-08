import { NextResponse } from "next/server";
import type { AuthUser } from "@/lib/auth/session";
import { handleApiError } from "@/lib/api/errors";
import { readJsonBody, readFormBody } from "@/lib/api/request-body";
import { enforceRateLimit, requestNetwork } from "@/lib/api/rate-limit";
import { getCurrentSessionFromRequest } from "@/lib/admin/auth";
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
    const network = requestNetwork(request);
    await enforceRateLimit("reportNetwork", network);
    const { id } = await context.params;
    const beachId = await resolveBeachId(id);
    const session = await getCurrentSessionFromRequest(request);
    if (session) await enforceRateLimit("reportUser", session.user.id);
    if (request.headers.get("content-type")?.includes("multipart/form-data")) {
      await enforceRateLimit("uploadNetwork", network);
      if (session) await enforceRateLimit("uploadUser", session.user.id);
    }
    const result = await createFlagReportForBeach(
      beachId,
      ...(await parseReportRequest(request, session?.user ?? null))
    );

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

async function parseReportRequest(
  request: Request,
  authenticatedUser: AuthUser | null
): Promise<
  [
    unknown,
    {
      photoEvidence?: {
        file: File;
        capturedAtClient?: Date | null;
        fileLastModifiedAt?: Date | null;
        userLatitude?: number | null;
        userLongitude?: number | null;
        locationAccuracyMeters?: number | null;
      };
      authenticatedUser?: AuthUser | null;
    }
  ]
> {
  const contentType = request.headers.get("content-type") ?? "";

  if (!contentType.includes("multipart/form-data")) {
    return [await readJsonBody(request), { authenticatedUser }];
  }

  const formData = await readFormBody(request);
  const metadata = readJsonField(formData, "metadata");
  const location = readJsonField(formData, "location");
  const photo = formData.get("photo");
  const input = {
    color: readStringField(formData, "color"),
    sourceType: readStringField(formData, "sourceType"),
    sourceId: readOptionalStringField(formData, "sourceId"),
    anonymousUserKey: readOptionalStringField(formData, "anonymousUserKey"),
    confidence: readNumberField(formData, "confidence") ?? 1,
    evidence: readOptionalStringField(formData, "evidence") ?? "none",
    metadata,
    location
  };

  return [
    input,
    {
      authenticatedUser,
      ...(photo instanceof File && photo.size > 0
        ? {
            photoEvidence: {
              file: photo,
              capturedAtClient: readDateField(formData, "capturedAtClient"),
              fileLastModifiedAt: readDateField(formData, "fileLastModifiedAt"),
              userLatitude: readNumberField(formData, "userLatitude"),
              userLongitude: readNumberField(formData, "userLongitude"),
              locationAccuracyMeters: readNumberField(
                formData,
                "locationAccuracyMeters"
              )
            }
          }
        : {})
    }
  ];
}

function readStringField(formData: FormData, key: string): string | undefined {
  const value = formData.get(key);

  return typeof value === "string" ? value : undefined;
}

function readOptionalStringField(formData: FormData, key: string) {
  const value = readStringField(formData, key);

  return value && value.trim() ? value : undefined;
}

function readNumberField(formData: FormData, key: string) {
  const value = readOptionalStringField(formData, key);

  if (!value) {
    return undefined;
  }

  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : undefined;
}

function readDateField(formData: FormData, key: string) {
  const value = readOptionalStringField(formData, key);

  if (!value) {
    return undefined;
  }

  const parsed = new Date(value);

  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

function readJsonField(formData: FormData, key: string) {
  const value = readOptionalStringField(formData, key);

  if (!value) {
    return undefined;
  }

  return JSON.parse(value);
}

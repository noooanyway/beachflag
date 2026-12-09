import { NextResponse } from "next/server";
import {
  AUTH_SESSION_COOKIE_NAME,
  deleteSessionByToken
} from "@/lib/auth/session";
import { getCurrentSessionFromRequest } from "@/lib/admin/auth";

export async function GET(request: Request) {
  const session = await getCurrentSessionFromRequest(request, { allowLocalAdmin: true });

  return NextResponse.json({ session });
}

export async function DELETE(request: Request) {
  const token = request.headers
    .get("cookie")
    ?.split(";")
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(`${AUTH_SESSION_COOKIE_NAME}=`))
    ?.split("=")
    .slice(1)
    .join("=");

  await deleteSessionByToken(token);

  const response = NextResponse.json({ ok: true });
  response.cookies.delete(AUTH_SESSION_COOKIE_NAME);

  return response;
}

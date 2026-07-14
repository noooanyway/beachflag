import { NextResponse } from "next/server";
import {
  AUTH_SESSION_COOKIE_NAME,
  deleteSessionByToken
} from "@/lib/auth/session";

export async function POST(request: Request) {
  await deleteSessionByToken(
    request.headers
      .get("cookie")
      ?.split(";")
      .map((cookie) => cookie.trim())
      .find((cookie) => cookie.startsWith(`${AUTH_SESSION_COOKIE_NAME}=`))
      ?.split("=")
      .slice(1)
      .join("=")
  );

  const response = NextResponse.json({ ok: true });
  response.cookies.delete(AUTH_SESSION_COOKIE_NAME);

  return response;
}

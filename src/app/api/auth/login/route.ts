import { NextResponse } from "next/server";
import { assertSameOrigin } from "@/lib/api/origin";
import { handleApiError } from "@/lib/api/errors";
import { AUTH_SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { loginUser } from "@/lib/db/auth-users";
import { readJsonBody } from "@/lib/api/request-body";
import { enforceRateLimit, requestNetwork } from "@/lib/api/rate-limit";
import { loginSchema } from "@/domain/auth/validation";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await enforceRateLimit("loginNetwork", requestNetwork(request));
    const input = loginSchema.parse(await readJsonBody(request));
    await enforceRateLimit("loginEmail", input.email);
    const result = await loginUser(input);
    const response = NextResponse.json({ user: result.user });

    response.cookies.set(AUTH_SESSION_COOKIE_NAME, result.session.token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      expires: result.session.expiresAt,
      secure: process.env.NODE_ENV === "production"
    });

    return response;
  } catch (error) {
    return handleApiError(error);
  }
}

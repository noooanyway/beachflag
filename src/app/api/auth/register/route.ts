import { NextResponse } from "next/server";
import { assertSameOrigin } from "@/lib/api/origin";
import { AUTH_SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { handleApiError } from "@/lib/api/errors";
import { registerUser } from "@/lib/db/auth-users";
import { readJsonBody } from "@/lib/api/request-body";
import { enforceRateLimit, requestNetwork } from "@/lib/api/rate-limit";
import { registerSchema } from "@/domain/auth/validation";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await enforceRateLimit("registerNetwork", requestNetwork(request));
    const input = registerSchema.parse(await readJsonBody(request));
    await enforceRateLimit("registerEmail", input.email);
    const result = await registerUser(input);
    const response = NextResponse.json({ user: result.user }, { status: 201 });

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

import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api/errors";
import { AUTH_SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { loginUser } from "@/lib/db/auth-users";

export async function POST(request: Request) {
  try {
    const result = await loginUser(await request.json());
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

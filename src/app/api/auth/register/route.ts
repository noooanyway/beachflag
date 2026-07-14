import { NextResponse } from "next/server";
import { AUTH_SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { handleApiError } from "@/lib/api/errors";
import { registerUser } from "@/lib/db/auth-users";

export async function POST(request: Request) {
  try {
    const result = await registerUser(await request.json());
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

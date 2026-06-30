import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ADMIN_COOKIE_NAME,
  isAdminTokenValid
} from "@/lib/admin/auth";
import { handleApiError, unauthorized } from "@/lib/api/errors";

const adminSessionSchema = z.object({
  token: z.string().min(1)
});

export async function POST(request: Request) {
  try {
    const { token } = adminSessionSchema.parse(await request.json());

    if (!isAdminTokenValid(token)) {
      unauthorized();
    }

    const response = NextResponse.json({ ok: true });

    response.cookies.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: process.env.NODE_ENV === "production"
    });

    return response;
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });

  response.cookies.delete(ADMIN_COOKIE_NAME);

  return response;
}

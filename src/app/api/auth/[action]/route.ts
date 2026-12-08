import { NextResponse } from "next/server";
import { z } from "zod";
import { emailSchema } from "@/domain/auth/validation";
import { handleApiError, notFound, unauthorized } from "@/lib/api/errors";
import { assertSameOrigin } from "@/lib/api/origin";
import { readJsonBody } from "@/lib/api/request-body";
import { enforceRateLimit, requestNetwork } from "@/lib/api/rate-limit";
import { AUTH_SESSION_COOKIE_NAME, getSessionFromRequest } from "@/lib/auth/session";
import { requestAccountToken, consumeAccountToken } from "@/lib/db/account-tokens";
import { prisma } from "@/lib/db/prisma";

export async function POST(request: Request, context: { params: Promise<{ action: string }> }) {
  try {
    assertSameOrigin(request);
    await enforceRateLimit("accountNetwork", requestNetwork(request));
    const { action } = await context.params;
    if (action === "forgot-password") {
      const { email } = z.object({ email: emailSchema }).parse(await readJsonBody(request));
      await enforceRateLimit("accountEmail", email);
      await requestAccountToken(email, "reset_password");
      return NextResponse.json({ message: "Se existir uma conta elegível, receberás uma ligação para recuperar a password." });
    }
    if (action === "reset-password" || action === "verify-email") {
      return NextResponse.json(await consumeAccountToken(await readJsonBody(request),
        action === "reset-password" ? "reset_password" : "verify_email"));
    }
    if (action !== "request-verification" && action !== "logout-all") notFound();
    const session = await getSessionFromRequest(request);
    if (!session || session.user.status !== "active") unauthorized("Inicia sessão para continuar.");
    await enforceRateLimit("accountUser", session.user.id);
    if (action === "request-verification") {
      if (session.user.email) {
        await enforceRateLimit("accountEmail", session.user.email);
        await requestAccountToken(session.user.email, "verify_email");
      }
      return NextResponse.json({ message: "Se o email ainda não estiver confirmado, receberás uma ligação de confirmação." });
    }
    await prisma.authSession.deleteMany({ where: { userId: session.user.id } });
    const response = NextResponse.json({ success: true });
    response.cookies.set(AUTH_SESSION_COOKIE_NAME, "", { path: "/", maxAge: 0, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
    return response;
  } catch (error) { return handleApiError(error); }
}

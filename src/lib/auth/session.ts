import { createHash, randomBytes } from "node:crypto";
import type { UserRole, UserStatus, VerifiedType } from "@/domain/auth/roles";
import { prisma } from "@/lib/db/prisma";
import type { Prisma } from "@prisma/client";

export const AUTH_SESSION_COOKIE_NAME = "beachflag_session";
const SESSION_TTL_DAYS = 14;

export interface AuthUser {
  id: string;
  name: string | null;
  email: string | null;
  role: UserRole;
  status: UserStatus;
  reputationScore: number;
  verifiedType: VerifiedType | null;
  isTrusted: boolean;
  emailVerified?: string | null;
}

export interface AuthSession {
  id: string;
  user: AuthUser;
  expiresAt: Date;
}

export async function createAuthSession(userId: string, db: Prisma.TransactionClient = prisma) {
  const token = randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60_000);

  await db.authSession.create({
    data: {
      userId,
      tokenHash,
      expiresAt
    }
  });

  return { token, expiresAt };
}

export async function getSessionFromRequest(request: Request) {
  return getSessionFromToken(readCookie(request.headers.get("cookie")));
}

export async function getSessionFromToken(token: string | null | undefined): Promise<AuthSession | null> {
  if (!token) {
    return null;
  }

  const session = await prisma.authSession.findUnique({
    where: { tokenHash: hashSessionToken(token) },
    include: { user: true }
  });

  if (!session || session.expiresAt <= new Date()) {
    if (session) {
      await prisma.authSession.delete({ where: { id: session.id } });
    }

    return null;
  }

  return {
    id: session.id,
    expiresAt: session.expiresAt,
    user: {
      id: session.user.id,
      name: session.user.displayName,
      email: session.user.email,
      role: session.user.role as UserRole,
      status: session.user.status as UserStatus,
      reputationScore: session.user.reputationScore,
      verifiedType: session.user.verifiedType as VerifiedType | null,
      isTrusted: session.user.isTrusted,
      emailVerified: session.user.emailVerified?.toISOString() ?? null
    }
  } satisfies AuthSession;
}

export async function deleteSessionByToken(token: string | null | undefined) {
  if (!token) {
    return;
  }

  await prisma.authSession
    .delete({ where: { tokenHash: hashSessionToken(token) } })
    .catch(() => undefined);
}

export function hashSessionToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function readCookie(cookieHeader: string | null) {
  if (!cookieHeader) {
    return undefined;
  }

  const cookies = new Map(
    cookieHeader.split(";").map((cookie) => {
      const [name, ...valueParts] = cookie.trim().split("=");

      return [name, valueParts.join("=")] as const;
    })
  );

  return cookies.get(AUTH_SESSION_COOKIE_NAME);
}

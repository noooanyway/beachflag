import type { AuthSession } from "@/lib/auth/session";
import { localAdminEnabled } from "@/domain/auth/local-admin";
import { prisma } from "@/lib/db/prisma";

export async function getLocalAdminSession(address: string): Promise<AuthSession | null> {
  if (!localAdminEnabled(address)) return null;
  // A separate local actor preserves foreign keys and identifies local writes.
  // No password, session token or authentication cookie is created.
  const user = await prisma.user.upsert({
    where: { email: "local-development@beachflag.local" },
    update: {},
    create: { email: "local-development@beachflag.local", displayName: "Administrador local (desenvolvimento)", role: "admin", status: "active" },
  });
  if (user.role !== "admin" || user.status !== "active") return null;
  return {
    id: "local-admin-development",
    expiresAt: new Date(Date.now() + 5 * 60_000),
    user: { id: user.id, name: user.displayName, email: user.email, role: "admin", status: "active",
      reputationScore: user.reputationScore, verifiedType: user.verifiedType, isTrusted: user.isTrusted },
  };
}

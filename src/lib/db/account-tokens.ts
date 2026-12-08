import { randomBytes } from "node:crypto";
import type { AccountTokenPurpose } from "@prisma/client";
import { z } from "zod";
import { passwordSchema } from "@/domain/auth/validation";
import { badRequest } from "@/lib/api/errors";
import { hashSessionToken } from "@/lib/auth/session";
import { hashPassword } from "@/lib/auth/password";
import { accountMailConfiguration, sendAccountMail } from "@/lib/auth/mail";
import { prisma } from "./prisma";

const tokenSchema = z.string().regex(/^[a-f0-9]{64}$/);
export async function requestAccountToken(email: string, purpose: AccountTokenPurpose) {
  const origin = accountMailConfiguration();
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || user.status !== "active" || (purpose === "verify_email" && user.emailVerified)) return;
  const token = randomBytes(32).toString("hex");
  const ttl = purpose === "reset_password" ? 30 * 60_000 : 24 * 60 * 60_000;
  const record = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id} FOR UPDATE`;
    await tx.accountToken.updateMany({ where: { userId: user.id, purpose, consumedAt: null }, data: { consumedAt: new Date() } });
    return tx.accountToken.create({ data: {
      userId: user.id, purpose, tokenHash: hashSessionToken(token), expiresAt: new Date(Date.now() + ttl)
    } });
  });
  const reset = purpose === "reset_password";
  const link = `${origin}/${reset ? "reset-password" : "verify-email"}#token=${token}`;
  try {
    await sendAccountMail({ to: email,
      subject: reset ? "BeachFlag — recuperar password" : "BeachFlag — confirmar email",
      text: `${reset ? "Define uma nova password" : "Confirma o teu email"}:\n\n${link}\n\nA ligação é de utilização única e expira em ${reset ? "30 minutos" : "24 horas"}.\nSe não pediste esta alteração, ignora este email.`
    });
  } catch {
    await prisma.accountToken.update({ where: { id: record.id }, data: { consumedAt: new Date() } });
    // Keep the response identical for known and unknown addresses; do not log tokens or recipients.
    console.error("Falha na entrega de um email de conta. Verifica a configuração SMTP.");
  }
}

export async function consumeAccountToken(input: unknown, purpose: AccountTokenPurpose) {
  const data = z.object({ token: tokenSchema, password: purpose === "reset_password" ? passwordSchema : z.string().optional() }).parse(input);
  const passwordHash = purpose === "reset_password" ? await hashPassword(data.password!) : undefined;
  return prisma.$transaction(async (tx) => {
    const token = await tx.accountToken.findUnique({ where: { tokenHash: hashSessionToken(data.token) } });
    if (!token || token.purpose !== purpose) badRequest("Ligação inválida ou expirada. Pede uma nova ligação.");
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${token.userId} FOR UPDATE`;
    const now = new Date();
    const user = await tx.user.findUnique({ where: { id: token.userId } });
    if (!user || user.status !== "active") badRequest("Ligação inválida ou expirada. Pede uma nova ligação.");
    const consumed = await tx.accountToken.updateMany({
      where: { id: token.id, purpose, consumedAt: null, expiresAt: { gt: now } }, data: { consumedAt: now }
    });
    if (!consumed.count) badRequest("Ligação inválida ou expirada. Pede uma nova ligação.");
    if (purpose === "reset_password") {
      await tx.user.update({ where: { id: token.userId }, data: { passwordHash } });
      await tx.authSession.deleteMany({ where: { userId: token.userId } });
      await tx.accountToken.updateMany({ where: { userId: token.userId, purpose, consumedAt: null }, data: { consumedAt: now } });
    } else {
      await tx.user.update({ where: { id: token.userId }, data: { emailVerified: now } });
    }
    return { success: true };
  });
}

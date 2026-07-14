import { loginSchema, registerSchema } from "@/domain/auth/validation";
import { badRequest, forbidden, unauthorized } from "@/lib/api/errors";
import { createAuthSession } from "@/lib/auth/session";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { prisma } from "./prisma";

export async function registerUser(input: unknown) {
  const data = registerSchema.parse(input);
  const existing = await prisma.user.findUnique({
    where: { email: data.email },
    select: { id: true }
  });

  if (existing) {
    badRequest("Já existe uma conta com este email.");
  }

  const user = await prisma.user.create({
    data: {
      displayName: data.name,
      email: data.email,
      passwordHash: await hashPassword(data.password),
      role: "normal_user",
      status: "active",
      isTrusted: false
    }
  });
  const session = await createAuthSession(user.id);

  return {
    user: serializeUser(user),
    session
  };
}

export async function loginUser(input: unknown) {
  const data = loginSchema.parse(input);
  const user = await prisma.user.findUnique({
    where: { email: data.email }
  });

  if (!user?.passwordHash) {
    unauthorized("Email ou password inválidos.");
  }

  if (user.status === "suspended") {
    forbidden("Conta suspensa.");
  }

  if (!(await verifyPassword(data.password, user.passwordHash))) {
    unauthorized("Email ou password inválidos.");
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() }
  });

  const session = await createAuthSession(user.id);

  return {
    user: serializeUser(user),
    session
  };
}

export function serializeUser(user: {
  id: string;
  displayName: string | null;
  email: string | null;
  role: string;
  status: string;
  reputationScore: number;
  verifiedType: string | null;
  isTrusted: boolean;
}) {
  return {
    id: user.id,
    name: user.displayName,
    email: user.email,
    role: user.role,
    status: user.status,
    reputationScore: user.reputationScore,
    verifiedType: user.verifiedType,
    isTrusted: user.isTrusted
  };
}

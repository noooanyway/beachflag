import type { Prisma } from "@prisma/client";
import {
  adminUsersFilterSchema,
  updateAdminUserSchema
} from "@/domain/auth/validation";
import type { AuthSession } from "@/lib/auth/session";
import { notFound } from "@/lib/api/errors";
import { prisma } from "./prisma";
import { createReputationEventInTransaction } from "./reputation";

export async function listAdminUsers(input: unknown = {}) {
  const filters = adminUsersFilterSchema.parse(input);

  const users = await prisma.user.findMany({
    where: {
      role: filters.role,
      status: filters.status,
      OR: filters.query
        ? [
            { displayName: { contains: filters.query, mode: "insensitive" } },
            { email: { contains: filters.query, mode: "insensitive" } }
          ]
        : undefined
    },
    orderBy: { createdAt: "desc" },
    take: filters.limit
  });

  return users.map((user) => ({
    id: user.id,
    name: user.displayName,
    email: user.email,
    role: user.role,
    status: user.status,
    reputationScore: user.reputationScore,
    verifiedType: user.verifiedType,
    isTrusted: user.isTrusted,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt
  }));
}

export async function getAdminUser(id: string) {
  const user = await prisma.user.findUnique({ where: { id } });

  if (!user) {
    notFound("Utilizador não encontrado.");
  }

  return user;
}

export async function updateAdminUser(
  id: string,
  input: unknown,
  actorSession: AuthSession
) {
  const data = updateAdminUserSchema.parse(input);
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${id} FOR UPDATE`;
    const current = await tx.user.findUnique({ where: { id } });

    if (!current) {
      notFound("Utilizador não encontrado.");
    }

    const nextRole = data.role ?? current.role;
    const isTrusted =
      data.isTrusted ??
      (nextRole === "trusted_user" || nextRole === "admin"
        ? true
        : current.isTrusted);

    const updated = await tx.user.update({
      where: { id },
      data: {
        role: data.role,
        status: data.status,
        verifiedType: data.verifiedType,
        isTrusted
      }
    });

    if (updated.status !== "active") {
      await tx.authSession.deleteMany({ where: { userId: id } });
      await tx.accountToken.updateMany({ where: { userId: id, consumedAt: null }, data: { consumedAt: new Date() } });
    }
    await createUserModerationEvents({
      tx,
      actorUserId: actorSession.user.id,
      targetUserId: id,
      before: current,
      after: updated,
      note: data.note
    });

    return {
      id: updated.id,
      name: updated.displayName,
      email: updated.email,
      role: updated.role,
      status: updated.status,
      reputationScore: (await tx.user.findUniqueOrThrow({ where: { id } })).reputationScore,
      verifiedType: updated.verifiedType,
      isTrusted: updated.isTrusted
    };
  });
}

async function createUserModerationEvents({
  tx,
  actorUserId,
  targetUserId,
  before,
  after,
  note
}: {
  tx: Prisma.TransactionClient;
  actorUserId: string;
  targetUserId: string;
  before: {
    role: string;
    status: string;
    verifiedType: string | null;
    isTrusted: boolean;
  };
  after: {
    role: string;
    status: string;
    verifiedType: string | null;
    isTrusted: boolean;
  };
  note?: string;
}) {
  const events: Prisma.ModerationEventCreateManyInput[] = [];
  const promotedTrusted =
    before.role !== "trusted_user" && after.role === "trusted_user";
  const markedTrusted = !before.isTrusted && after.isTrusted;

  if (before.role !== after.role) {
    events.push({
      actorUserId,
      action: promotedTrusted ? "user_promoted_trusted" : "user_role_changed",
      notes: note ?? "Role do utilizador alterada.",
      metadata: { targetUserId, before: before.role, after: after.role }
    });
  }

  if (before.status !== after.status) {
    events.push({
      actorUserId,
      action: "user_status_changed",
      notes: note ?? "Estado do utilizador alterado.",
      metadata: { targetUserId, before: before.status, after: after.status }
    });
  }

  if (before.verifiedType !== after.verifiedType) {
    events.push({
      actorUserId,
      action: "user_verified_type_changed",
      notes: note ?? "Tipo de fonte verificada alterado.",
      metadata: {
        targetUserId,
        before: before.verifiedType,
        after: after.verifiedType
      }
    });
  }

  if (markedTrusted && before.role === after.role) {
    events.push({
      actorUserId,
      action: "user_promoted_trusted",
      notes: note ?? "Utilizador marcado como confiável.",
      metadata: { targetUserId }
    });
  }

  if (events.length) {
    await tx.moderationEvent.createMany({ data: events });
  }

  if (promotedTrusted || markedTrusted) {
    await createReputationEventInTransaction(tx, {
      userId: targetUserId,
      type: "trusted_promotion",
      reason: note ?? "Utilizador promovido a fonte confiável.",
      createdByUserId: actorUserId,
      metadata: {
        beforeRole: before.role,
        afterRole: after.role,
        beforeTrusted: before.isTrusted,
        afterTrusted: after.isTrusted
      }
    });
  }
}

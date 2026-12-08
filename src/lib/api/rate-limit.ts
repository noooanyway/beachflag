import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { RATE_LIMITS, type RateLimitPolicy, type RateLimitRule } from "@/domain/reports/rate-limits";
import { ApiError } from "./errors";
import { prisma } from "@/lib/db/prisma";

let nextCleanupAt = 0;

export function rateLimitKey(policy: string, identity: string) {
  const secret = process.env.RATE_LIMIT_SECRET;
  if (!secret || secret.length < 32) {
    throw new ApiError(503, "Proteção temporariamente indisponível. Tenta novamente mais tarde.");
  }
  return createHmac("sha256", secret).update(JSON.stringify([policy, identity])).digest("hex");
}

export function requestNetwork(request: Request) {
  const header = process.env.RATE_LIMIT_IP_HEADER?.trim().toLowerCase();
  // The trusted reverse proxy must overwrite this header with one address and
  // prevent direct access to the origin. Client-supplied forwarding chains are ignored.
  const address = header ? request.headers.get(header)?.trim() : undefined;
  if (!address || !isIP(address)) return "unidentified-network";
  if (isIP(address) === 4) return address;
  const normalized = new URL(`http://[${address}]`).hostname.slice(1, -1).toLowerCase();
  const mapped = /^::ffff:([a-f0-9]+):([a-f0-9]+)$/.exec(normalized);
  if (mapped) {
    const first = parseInt(mapped[1], 16);
    const second = parseInt(mapped[2], 16);
    return [first >> 8, first & 255, second >> 8, second & 255].join(".");
  }
  return normalized;
}

export async function consumeRateLimit(key: string, rule: RateLimitRule) {
  // The database clock and ON CONFLICT serialize increments from every app
  // process. Blocked requests do not extend the window or grow count indefinitely.
  const [counter] = await prisma.$queryRaw<Array<{ count: number; expiresAt: Date; now: Date }>>`
    INSERT INTO "RateLimitCounter" ("key", "count", "expiresAt")
    VALUES (${key}, 1, statement_timestamp() + ${rule.windowSeconds} * interval '1 second')
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE
        WHEN "RateLimitCounter"."expiresAt" <= statement_timestamp() THEN 1
        ELSE LEAST("RateLimitCounter"."count" + 1, ${rule.limit + 1})
      END,
      "expiresAt" = CASE
        WHEN "RateLimitCounter"."expiresAt" <= statement_timestamp() THEN EXCLUDED."expiresAt"
        ELSE "RateLimitCounter"."expiresAt"
      END
    RETURNING "count", "expiresAt", statement_timestamp() AS "now"
  `;
  if (Date.now() >= nextCleanupAt) {
    nextCleanupAt = Date.now() + 60_000;
    try {
      await prisma.$executeRaw`
        DELETE FROM "RateLimitCounter"
        WHERE "key" IN (
          SELECT "key" FROM "RateLimitCounter"
          WHERE "expiresAt" < statement_timestamp() - interval '24 hours'
          ORDER BY "expiresAt" LIMIT 1000
        )
        AND "expiresAt" < statement_timestamp() - interval '24 hours'
      `;
    } catch (error) {
      console.error("Não foi possível limpar contadores antigos", error);
    }
  }
  return {
    allowed: counter.count <= rule.limit,
    retryAfterSeconds: Math.max(1, Math.ceil((counter.expiresAt.getTime() - counter.now.getTime()) / 1000))
  };
}

export async function enforceRateLimit(policy: RateLimitPolicy, identity: string) {
  const key = rateLimitKey(policy, identity);
  let decision;
  try {
    decision = await consumeRateLimit(key, RATE_LIMITS[policy]);
  } catch (error) {
    console.error("Falha na proteção de frequência de pedidos", error);
    throw new ApiError(503, "Proteção temporariamente indisponível. Tenta novamente mais tarde.");
  }
  if (!decision.allowed) {
    const seconds = decision.retryAfterSeconds;
    const minutes = Math.ceil(seconds / 60);
    throw new ApiError(
      429,
      `Demasiados pedidos. Tenta novamente dentro de ${minutes} ${minutes === 1 ? "minuto" : "minutos"}.`,
      { code: "rate_limited", retryAfterSeconds: seconds },
      { "Retry-After": String(seconds) }
    );
  }
}

// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { consumeRateLimit as Consume } from "@/lib/api/rate-limit";

const databaseUrl = process.env.RATE_LIMIT_TEST_DATABASE_URL;
let db: PrismaClient;
let consume: typeof Consume;
const prefix = "integration-rate-limit-";

// This suite uses a separately migrated disposable PostgreSQL schema. The
// normal unit suite does not write to the user's application database.
describe.skipIf(!databaseUrl)("rate limit persistence in PostgreSQL", () => {
  beforeAll(async () => {
    const target = new URL(databaseUrl!);
    if (!["localhost", "127.0.0.1"].includes(target.hostname) ||
      !target.searchParams.get("schema")?.startsWith("beachflag_rate_limit_test_")) {
      throw new Error("Os testes de integração exigem um esquema local isolado.");
    }
    vi.stubEnv("DATABASE_URL", databaseUrl!);
    db = (await import("@/lib/db/prisma")).prisma;
    consume = (await import("@/lib/api/rate-limit")).consumeRateLimit;
  });

  afterAll(async () => {
    if (db) {
      await db.rateLimitCounter.deleteMany({ where: { key: { startsWith: prefix } } });
      await db.$disconnect();
    }
    vi.unstubAllEnvs();
  });

  it("allows exactly the budget under concurrent requests", async () => {
    const key = prefix + crypto.randomUUID();
    const attempts = await Promise.all(Array.from({ length: 20 }, () =>
      consume(key, { limit: 6, windowSeconds: 300 })
    ));
    expect(attempts.filter((attempt) => attempt.allowed)).toHaveLength(6);
    const stored = await db.rateLimitCounter.findUniqueOrThrow({ where: { key } });
    expect(stored.count).toBe(7);
    expect(attempts.every((attempt) => attempt.retryAfterSeconds > 0)).toBe(true);
  });

  it("retains a budget across connections, resets on expiry and isolates keys", async () => {
    const key = prefix + crypto.randomUUID();
    const { PrismaClient } = await import("@prisma/client");
    const second = new PrismaClient();
    try {
      await consume(key, { limit: 1, windowSeconds: 300 });
      expect((await second.rateLimitCounter.findUniqueOrThrow({ where: { key } })).count).toBe(1);
      const blocked = await consume(key, { limit: 1, windowSeconds: 300 });
      expect(blocked.allowed).toBe(false);
      expect((await consume(key + "-other", { limit: 1, windowSeconds: 300 })).allowed).toBe(true);
      const expiry = (await second.rateLimitCounter.findUniqueOrThrow({ where: { key } })).expiresAt;
      await consume(key, { limit: 1, windowSeconds: 300 });
      expect((await second.rateLimitCounter.findUniqueOrThrow({ where: { key } })).expiresAt).toEqual(expiry);
      await second.rateLimitCounter.update({
        where: { key }, data: { expiresAt: new Date(Date.now() - 60_000) }
      });
      expect((await consume(key, { limit: 1, windowSeconds: 300 })).allowed).toBe(true);
    } finally {
      await second.$disconnect();
    }
  });
});

// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import type { recalculateBeachState, getOrCalculateBeachState } from "@/lib/db/flag-state";

const databaseUrl = process.env.FLAG_STATE_TEST_DATABASE_URL;
let db: PrismaClient;
let recalculate: typeof recalculateBeachState;
let readState: typeof getOrCalculateBeachState;
const prefix = "integration-flag-state-";

describe.skipIf(!databaseUrl)("flag state persistence in isolated PostgreSQL", () => {
  beforeAll(async () => {
    const target = new URL(databaseUrl!);
    if (!["localhost", "127.0.0.1"].includes(target.hostname) ||
      !target.searchParams.get("schema")?.startsWith("beachflag_flag_state_test_")) {
      throw new Error("Os testes de integração exigem um esquema local isolado.");
    }
    vi.stubEnv("DATABASE_URL", databaseUrl!);
    db = (await import("@/lib/db/prisma")).prisma;
    const stateModule = await import("@/lib/db/flag-state");
    recalculate = stateModule.recalculateBeachState;
    readState = stateModule.getOrCalculateBeachState;
  });

  afterAll(async () => {
    if (db) {
      await db.beach.deleteMany({ where: { slug: { startsWith: prefix } } });
      await db.source.deleteMany({ where: { name: { startsWith: prefix } } });
      await db.user.deleteMany({ where: { displayName: { startsWith: prefix } } });
      await db.$disconnect();
    }
    vi.unstubAllEnvs();
  });

  async function fixture() {
    const beach = await db.beach.create({ data: {
      name: "Praia de teste", slug: prefix + crypto.randomUUID(), latitude: 38, longitude: -9
    } });
    const sources = await Promise.all([0, 1, 2].map(async () => {
      const user = await db.user.create({ data: { displayName: prefix + crypto.randomUUID() } });
      return db.source.create({ data: { type: "normal_user", userId: user.id, name: prefix + user.id } });
    }));
    const report = (index: number, color: "green" | "red" | "unknown", reportedAt: Date) =>
      db.flagReport.create({ data: {
        beachId: beach.id, sourceId: sources[index].id, userId: sources[index].userId,
        flagColor: color, reportedAt, distanceMeters: 100
      } });
    return { beach, sources, report };
  }

  it("persists actual confidence, expires without new reports and invalidates old rule caches", async () => {
    const { beach, report } = await fixture();
    const now = new Date();
    await report(0, "green", now);
    await report(1, "green", now);
    const confirmed = await recalculate(beach.id, { now });
    expect(confirmed.state.status).toBe("confirmed");
    expect(confirmed.persistedState.confidenceScore).toBe(confirmed.calculatedState.confidenceScore);
    expect(confirmed.persistedState.validUntil).toEqual(new Date(now.getTime() + 10 * 60_000 + 1));

    const older = new Date(now.getTime() - 31 * 60_000);
    await db.flagReport.updateMany({ where: { beachId: beach.id }, data: { reportedAt: older } });
    await db.flagState.update({ where: { beachId: beach.id }, data: { validUntil: new Date(0) } });
    expect((await readState(beach.id))?.status).toBe("low_confidence");

    await db.flagReport.updateMany({ where: { beachId: beach.id }, data: {
      reportedAt: new Date(now.getTime() - 121 * 60_000)
    } });
    await db.flagState.update({ where: { beachId: beach.id }, data: {
      explanation: {}, validUntil: new Date(now.getTime() + 60_000), confidenceScore: 1, status: "confirmed"
    } });
    const stale = await readState(beach.id);
    expect(stale).toMatchObject({ status: "stale", currentColor: "unknown", lastObservedColor: "green", confidenceScore: 0 });
  });

  it("holds a lone opposing account through repeated recalculations and accepts a second account", async () => {
    const { beach, report } = await fixture();
    const start = new Date("2026-12-08T12:00:00Z");
    await report(0, "green", start);
    await report(1, "green", start);
    expect((await recalculate(beach.id, { now: start })).state.status).toBe("confirmed");
    const later = new Date(start.getTime() + 61 * 60_000);
    await report(2, "red", later);
    for (let i = 0; i < 3; i++) {
      const result = await recalculate(beach.id, { now: later });
      expect(result.state).toMatchObject({ status: "candidate", currentColor: "green" });
      expect(result.persistedState.lastConfirmedColor).toBe("green");
    }
    await report(1, "red", later);
    expect((await recalculate(beach.id, { now: later })).state).toMatchObject({ currentColor: "red", status: "confirmed" });
  });

  it("counts accounts once across source records and lets unknown supersede their earlier colour", async () => {
    const { beach, sources, report } = await fixture();
    const now = new Date();
    await report(0, "green", new Date(now.getTime() - 1_000));
    const otherSource = await db.source.create({ data: {
      type: "trusted_user", userId: sources[0].userId, name: prefix + crypto.randomUUID()
    } });
    await db.flagReport.create({ data: {
      beachId: beach.id, sourceId: otherSource.id, userId: sources[0].userId,
      flagColor: "red", reportedAt: now, distanceMeters: 100
    } });
    const state = await recalculate(beach.id, { now });
    expect(state.state).toMatchObject({ currentColor: "red", status: "low_confidence", calculatedFromReportCount: 1 });
    await report(0, "unknown", new Date(now.getTime() + 1_000));
    expect((await recalculate(beach.id, { now: new Date(now.getTime() + 1_000) })).state.status).toBe("no_data");
  });
});

// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { enforceRateLimit, rateLimitKey, requestNetwork } from "@/lib/api/rate-limit";
import { handleApiError } from "@/lib/api/errors";

const database = vi.hoisted(() => ({ $queryRaw: vi.fn(), $executeRaw: vi.fn() }));
vi.mock("@/lib/db/prisma", () => ({ prisma: database }));

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("RATE_LIMIT_SECRET", "test-secret-with-more-than-thirty-two-characters");
  vi.stubEnv("RATE_LIMIT_IP_HEADER", "");
  database.$executeRaw.mockResolvedValue(0);
});
afterEach(() => vi.unstubAllEnvs());

describe("request identities", () => {
  it("ignores forwarding headers unless an operator explicitly trusts one", () => {
    const request = new Request("http://localhost", { headers: {
      "x-forwarded-for": "192.0.2.1", "x-real-ip": "198.51.100.1"
    } });
    expect(requestNetwork(request)).toBe("unidentified-network");
    vi.stubEnv("RATE_LIMIT_IP_HEADER", "x-real-ip");
    expect(requestNetwork(request)).toBe("198.51.100.1");
    expect(requestNetwork(new Request("http://localhost", {
      headers: { "x-real-ip": "192.0.2.1, 198.51.100.1" }
    }))).toBe("unidentified-network");
  });

  it("canonicalizes equivalent IPv6 and mapped IPv4 addresses", () => {
    vi.stubEnv("RATE_LIMIT_IP_HEADER", "x-real-ip");
    const identity = (value: string) => requestNetwork(new Request("http://localhost", {
      headers: { "x-real-ip": value }
    }));
    expect(identity("2001:0DB8:0:0:0:0:0:1")).toBe(identity("2001:db8::1"));
    expect(identity("::ffff:192.0.2.1")).toBe(identity("192.0.2.1"));
    expect(identity("0:0:0:0:0:ffff:c000:201")).toBe(identity("192.0.2.1"));
  });

  it("stores stable keyed hashes, separated by policy", () => {
    expect(rateLimitKey("loginEmail", "person@example.com")).toMatch(/^[a-f0-9]{64}$/);
    expect(rateLimitKey("loginEmail", "person@example.com")).toBe(rateLimitKey("loginEmail", "person@example.com"));
    expect(rateLimitKey("registerEmail", "person@example.com")).not.toBe(rateLimitKey("loginEmail", "person@example.com"));
    vi.stubEnv("RATE_LIMIT_SECRET", "");
    expect(() => rateLimitKey("loginEmail", "person@example.com")).toThrow();
  });
});

describe("persistent limiter response", () => {
  it("allows the last permitted request", async () => {
    database.$queryRaw.mockResolvedValue([{
      count: 10, expiresAt: new Date("2026-12-08T12:15:00Z"), now: new Date("2026-12-08T12:14:00Z")
    }]);
    await expect(enforceRateLimit("loginEmail", "test@example.com")).resolves.toBeUndefined();
  });

  it("returns HTTP 429 and the remaining wait in Retry-After", async () => {
    database.$queryRaw.mockResolvedValue([{
      count: 11, expiresAt: new Date("2026-12-08T12:15:00Z"), now: new Date("2026-12-08T12:14:45.100Z")
    }]);
    const error = await enforceRateLimit("loginEmail", "test@example.com").catch((problem: unknown) => problem);
    const response = handleApiError(error);
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("15");
    expect(await response.json()).toMatchObject({
      details: { code: "rate_limited", retryAfterSeconds: 15 }
    });
  });

  it("does not bypass limits when persistence fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    database.$queryRaw.mockRejectedValue(new Error("Database unavailable"));
    await expect(enforceRateLimit("reportNetwork", "test")).rejects.toMatchObject({ status: 503 });
    log.mockRestore();
  });
});

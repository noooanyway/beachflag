// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthSession } from "@/lib/auth/session";
import { getCurrentSessionFromRequest } from "@/lib/admin/auth";
import { GET as listBeachRoute, POST as createBeachRoute } from "@/app/api/beaches/route";
import { POST as createObservationRoute } from "@/app/api/ml/observations/route";
import { enforceRateLimit } from "@/lib/api/rate-limit";
import { ApiError } from "@/lib/api/errors";

vi.mock("@/lib/admin/auth", () => ({
  getCurrentSessionFromRequest: vi.fn()
}));
const { createBeach, listBeaches, createMLObservation } = vi.hoisted(() => ({
  createBeach: vi.fn<(input: unknown) => Promise<unknown>>(),
  listBeaches: vi.fn<() => Promise<unknown[]>>(),
  createMLObservation: vi.fn<(input: unknown) => Promise<unknown>>()
}));
vi.mock("@/lib/db/beaches", () => ({ createBeach, listBeaches }));
vi.mock("@/lib/db/ml-observations", () => ({ createMLObservation }));
vi.mock("@/lib/api/rate-limit", () => ({ enforceRateLimit: vi.fn().mockResolvedValue(undefined) }));

function session(
  role: AuthSession["user"]["role"],
  status: AuthSession["user"]["status"] = "active"
): AuthSession {
  return {
    id: "session",
    expiresAt: new Date(Date.now() + 60_000),
    user: {
      id: "user", name: "Teste", email: "test@example.com",
      role, status, reputationScore: 0, verifiedType: null, isTrusted: false
    }
  };
}

const origin = "http://localhost:3000";
const crossSiteHeaders: Record<string, string>[] = [
  { Origin: "https://external.example" },
  { "Sec-Fetch-Site": "cross-site" }
];
const routes = [
  {
    path: "/api/beaches",
    handler: createBeachRoute,
    write: createBeach,
    input: { name: "Praia de teste", latitude: 38.6, longitude: -9.2 },
    result: { id: "beach" },
    response: { beach: { id: "beach" } }
  },
  {
    path: "/api/ml/observations",
    handler: createObservationRoute,
    write: createMLObservation,
    input: { cameraId: "camera", beachId: "beach", predictedColor: "red", confidence: 0.9 },
    result: { observation: { id: "observation" } },
    response: { observation: { id: "observation" } }
  }
];

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getCurrentSessionFromRequest).mockResolvedValue(null);
});
afterEach(() => vi.unstubAllEnvs());

it("accepts only the configured public origin behind an internal server hostname", async () => {
  vi.stubEnv("APP_URL", "https://beachflag.example");
  vi.mocked(getCurrentSessionFromRequest).mockResolvedValue(session("admin"));
  createBeach.mockResolvedValue({ id: "beach" });
  const makeRequest = (origin: string) => new Request("http://internal:3000/api/beaches", {
    method: "POST", headers: { "content-type": "application/json", origin },
    body: JSON.stringify({ name: "Praia", latitude: 38, longitude: -9 })
  });
  expect((await createBeachRoute(makeRequest("https://beachflag.example"))).status).toBe(201);
  expect((await createBeachRoute(makeRequest("http://internal:3000"))).status).toBe(403);
});

describe.each(routes)("privileged POST $path", ({ path, handler, write, input, result, response }) => {
  function request(headers: Record<string, string> = {}, body = JSON.stringify(input)) {
    return new Request(origin + path, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin, ...headers },
      body
    });
  }

  it("rejects anonymous callers before parsing the body or writing", async () => {
    const reply = await handler(request({}, "invalid JSON"));
    expect(reply.status).toBe(401);
    expect(write).not.toHaveBeenCalled();
  });

  it.each([
    "normal_user", "trusted_user", "lifeguard", "concessionaire", "municipality", "moderator"
  ] as const)("rejects an active %s account", async (role) => {
    vi.mocked(getCurrentSessionFromRequest).mockResolvedValue(session(role));
    const reply = await handler(request());
    expect(reply.status).toBe(403);
    expect(write).not.toHaveBeenCalled();
  });

  it.each(["suspended", "pending_verification"] as const)(
    "rejects an administrator whose account is %s",
    async (status) => {
      vi.mocked(getCurrentSessionFromRequest).mockResolvedValue(session("admin", status));
      const reply = await handler(request());
      expect(reply.status).toBe(403);
      expect(write).not.toHaveBeenCalled();
    }
  );

  it("keeps the existing successful response for an active administrator", async () => {
    vi.mocked(getCurrentSessionFromRequest).mockResolvedValue(session("admin"));
    write.mockResolvedValue(result);
    const reply = await handler(request());
    expect(reply.status).toBe(201);
    expect(await reply.json()).toEqual(response);
    expect(write).toHaveBeenCalledTimes(1);
    expect(write).toHaveBeenCalledWith(input);
  });

  it.each(crossSiteHeaders)("rejects a cross-site write even with an administrator session", async (headers) => {
    vi.mocked(getCurrentSessionFromRequest).mockResolvedValue(session("admin"));
    const reply = await handler(request(headers));
    expect(reply.status).toBe(403);
    expect(write).not.toHaveBeenCalled();
  });
});

it("keeps the beach catalogue publicly readable without a session", async () => {
  listBeaches.mockResolvedValue([]);
  const reply = await listBeachRoute();
  expect(reply.status).toBe(200);
  expect(await reply.json()).toEqual({ beaches: [] });
  expect(getCurrentSessionFromRequest).not.toHaveBeenCalled();
});

it("bounds ML request bodies before publishing observations", async () => {
  vi.mocked(getCurrentSessionFromRequest).mockResolvedValue(session("admin"));
  const response = await createObservationRoute(new Request(origin + "/api/ml/observations", {
    method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify({ rawPayload: "x".repeat(17_000) })
  }));
  expect(response.status).toBe(413);
  expect(createMLObservation).not.toHaveBeenCalled();
});

it("limits ML publication frequency before parsing or writing", async () => {
  vi.mocked(getCurrentSessionFromRequest).mockResolvedValue(session("admin"));
  vi.mocked(enforceRateLimit).mockRejectedValueOnce(new ApiError(429, "Limite de ensaio"));
  const response = await createObservationRoute(new Request(origin + "/api/ml/observations", { method: "POST", headers: { Origin: origin }, body: "invalid" }));
  expect(response.status).toBe(429);
  expect(createMLObservation).not.toHaveBeenCalled();
});

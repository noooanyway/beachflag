// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/admin/cameras/discovery/preview/route";
import manifest from "@/data/camera-sources.json";
import type { AuthSession } from "@/lib/auth/session";

const mocks = vi.hoisted(() => ({ session: vi.fn(), limit: vi.fn(), cameras: vi.fn(), resolve: vi.fn() }));
vi.mock("@/lib/admin/auth", () => ({ getCurrentSessionFromRequest: mocks.session }));
vi.mock("@/lib/api/rate-limit", () => ({ enforceRateLimit: mocks.limit }));
vi.mock("@/lib/db/prisma", () => ({ prisma: { camera: { findMany: mocks.cameras } } }));
vi.mock("@/lib/cameras/feed-resolver", () => ({ resolveCameraFeed: mocks.resolve }));
const source = manifest.sources.find((source) => source.name === "Praia da Galé")!;
const session = (role: string) => ({ user: { id: "admin", role, status: "active" } }) as AuthSession;
const request = (body: unknown = { sourcePageUrl: source.sourcePageUrl }, origin = "http://localhost:3000") => new Request("http://localhost:3000/api/admin/cameras/discovery/preview", {
  method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify(body),
});
beforeEach(() => {
  vi.resetAllMocks(); mocks.session.mockResolvedValue(session("admin")); mocks.cameras.mockResolvedValue([]);
  mocks.resolve.mockResolvedValue({ kind: "video", url: "https://example.test/live.m3u8" });
});
it("previews Galé without creating or requiring a beach association", async () => {
  const response = await POST(request());
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("no-store, private");
  expect(mocks.resolve).toHaveBeenCalledWith({ sourcePageUrl: source.sourcePageUrl, streamUrl: null, snapshotUrl: null, usagePermission: "unknown" });
  expect(mocks.limit).toHaveBeenCalledWith("cameraPreview", "admin");
});
it("requires admin access and same-origin requests before contacting a provider", async () => {
  mocks.session.mockResolvedValue(null);
  expect((await POST(request())).status).toBe(401);
  for (const role of ["normal_user", "moderator"]) {
    mocks.session.mockResolvedValue(session(role)); expect((await POST(request())).status).toBe(403);
  }
  mocks.session.mockResolvedValue(session("admin"));
  expect((await POST(request(undefined, "https://other.example"))).status).toBe(403);
  expect(mocks.resolve).not.toHaveBeenCalled(); expect(mocks.cameras).not.toHaveBeenCalled();
});
it("rejects arbitrary URLs, malformed input and client permission overrides", async () => {
  for (const body of [{ sourcePageUrl: "http://127.0.0.1/secret" }, { sourcePageUrl: `${source.sourcePageUrl}?other=1` }, { sourcePageUrl: "https://beachcam.meo.pt/livecams/not-in-catalogue/" }]) {
    expect((await POST(request(body))).status).toBe(404);
  }
  expect((await POST(request({}))).status).toBe(400);
  expect((await POST(request({ sourcePageUrl: source.sourcePageUrl, usagePermission: "allowed" }))).status).toBe(400);
  expect((await POST(new Request("http://localhost:3000/api/admin/cameras/discovery/preview", { method: "POST", headers: { Origin: "http://localhost:3000" }, body: "{" }))).status).toBe(400);
  expect(mocks.resolve).not.toHaveBeenCalled(); expect(mocks.cameras).not.toHaveBeenCalled();
});
it("honours existing camera configuration and rejects any denied duplicate", async () => {
  const camera = { sourcePageUrl: source.sourcePageUrl, streamUrl: "https://example.test/custom.m3u8", snapshotUrl: null, usagePermission: "allowed" };
  mocks.cameras.mockResolvedValue([camera]);
  expect((await POST(request())).status).toBe(200);
  expect(mocks.resolve).toHaveBeenCalledWith(camera);
  mocks.resolve.mockClear();
  mocks.cameras.mockResolvedValue([camera, { ...camera, usagePermission: "denied" }]);
  expect((await POST(request())).status).toBe(403);
  expect(mocks.resolve).not.toHaveBeenCalled();
  expect(mocks.cameras.mock.calls[0][0].where.sourcePageUrl.in).toEqual([source.sourcePageUrl.replace(/\/$/, ""), source.sourcePageUrl]);
});
it("stops before provider access when rate limited", async () => {
  const { ApiError } = await import("@/lib/api/errors");
  mocks.limit.mockRejectedValue(new ApiError(429, "Demasiados pedidos"));
  expect((await POST(request())).status).toBe(429);
  expect(mocks.resolve).not.toHaveBeenCalled(); expect(mocks.cameras).not.toHaveBeenCalled();
});

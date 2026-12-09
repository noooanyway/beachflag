// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/admin/cameras/[id]/preview/route";
import type { AuthSession } from "@/lib/auth/session";

const mocks = vi.hoisted(() => ({ session: vi.fn(), limit: vi.fn(), camera: vi.fn(), resolve: vi.fn() }));
vi.mock("@/lib/admin/auth", () => ({ getCurrentSessionFromRequest: mocks.session }));
vi.mock("@/lib/api/rate-limit", () => ({ enforceRateLimit: mocks.limit }));
vi.mock("@/lib/db/prisma", () => ({ prisma: { camera: { findUnique: mocks.camera } } }));
vi.mock("@/lib/cameras/feed-resolver", () => ({ resolveCameraFeed: mocks.resolve }));
const session = (role: string, status = "active") => ({ user: { id: "admin", role, status } }) as AuthSession;
const request = (origin = "http://localhost:3000") => new Request("http://localhost:3000/api/admin/cameras/a/preview", { method: "POST", headers: { Origin: origin } });
const context = { params: Promise.resolve({ id: "a" }) };
beforeEach(() => { vi.resetAllMocks(); mocks.session.mockResolvedValue(null); });
it("does not contact the provider for anonymous or non-admin accounts", async () => {
  expect((await POST(request(), context)).status).toBe(401);
  for (const role of ["normal_user", "moderator"]) {
    mocks.session.mockResolvedValue(session(role));
    expect((await POST(request(), context)).status).toBe(403);
  }
  mocks.session.mockResolvedValue(session("admin", "suspended"));
  expect((await POST(request(), context)).status).toBe(403);
  expect(mocks.resolve).not.toHaveBeenCalled(); expect(mocks.camera).not.toHaveBeenCalled();
});
it("rejects cross-origin calls and missing cameras", async () => {
  mocks.session.mockResolvedValue(session("admin"));
  expect((await POST(request("https://other.example"), context)).status).toBe(403);
  mocks.camera.mockResolvedValue(null);
  expect((await POST(request(), context)).status).toBe(404);
  expect(mocks.resolve).not.toHaveBeenCalled();
});
it("returns a private uncached preview only after authentication and rate limiting", async () => {
  mocks.session.mockResolvedValue(session("admin")); mocks.camera.mockResolvedValue({ streamUrl: "https://example.test/live.m3u8" });
  mocks.resolve.mockResolvedValue({ kind: "video", url: "https://example.test/live.m3u8?token=short-lived" });
  const response = await POST(request(), context);
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("no-store, private");
  expect(mocks.limit).toHaveBeenCalledWith("cameraPreview", "admin");
  expect(await response.json()).toMatchObject({ feed: { kind: "video" } });
});

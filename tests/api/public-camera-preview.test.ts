// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { GET } from "@/app/api/beaches/[id]/cameras/[cameraId]/preview/route";
import { ApiError } from "@/lib/api/errors";
const mocks = vi.hoisted(() => ({ beach: vi.fn(), camera: vi.fn(), limit: vi.fn(), resolve: vi.fn() }));
vi.mock("@/lib/db/beaches", () => ({ resolveBeachId: mocks.beach }));
vi.mock("@/lib/db/prisma", () => ({ prisma: { camera: { findFirst: mocks.camera } } }));
vi.mock("@/lib/api/rate-limit", () => ({ enforceRateLimit: mocks.limit, requestNetwork: () => "test" }));
vi.mock("@/lib/cameras/feed-resolver", () => ({ resolveCameraFeed: mocks.resolve }));
const camera = { publicPlaybackEnabled: true, isActive: true, catalogueStatus: "reviewing", usagePermission: "allowed", flagVisibility: "not_visible", sourcePageUrl: "https://beachcam.meo.pt/livecams/praia-da-gale/" };
const context = { params: Promise.resolve({ id: "beach", cameraId: "cam" }) };
const request = new Request("http://localhost:3000/api/beaches/beach/cameras/cam/preview");
beforeEach(() => { vi.resetAllMocks(); mocks.beach.mockResolvedValue("beach-id"); mocks.camera.mockResolvedValue(camera); });
it.each([{ publicPlaybackEnabled: false }, { isActive: false }, { usagePermission: "unknown" }, { usagePermission: "denied" }, { catalogueStatus: "discarded" }])("does not resolve a feed when public access is blocked: %j", async (change) => {
  mocks.camera.mockResolvedValue({ ...camera, ...change });
  expect((await GET(request, context)).status).toBe(404);
  expect(mocks.resolve).not.toHaveBeenCalled();
});
it("keeps public viewing independent from flag visibility and authorizes on every request", async () => {
  mocks.resolve.mockResolvedValue({ kind: "video", url: "https://example.test/live.m3u8?temporary" });
  const response = await GET(request, context);
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("no-store, private");
  expect(mocks.camera).toHaveBeenCalledWith({ where: { id: "cam", beachId: "beach-id" } });
  expect(mocks.limit).toHaveBeenCalledWith("cameraPreview", "public:test");
  expect(mocks.resolve).toHaveBeenCalledWith(camera);
});
it("blocks hidden beaches and unknown cameras before contacting a supplier", async () => {
  mocks.beach.mockRejectedValueOnce(new ApiError(404, "Praia não encontrada"));
  expect((await GET(request, context)).status).toBe(404);
  expect(mocks.camera).not.toHaveBeenCalled();
  mocks.camera.mockResolvedValueOnce(null);
  expect((await GET(request, context)).status).toBe(404);
  expect(mocks.resolve).not.toHaveBeenCalled();
});
it("honours rate limits before resolving provider tokens", async () => {
  mocks.limit.mockRejectedValueOnce(new ApiError(429, "Demasiados pedidos"));
  expect((await GET(request, context)).status).toBe(429);
  expect(mocks.resolve).not.toHaveBeenCalled();
});

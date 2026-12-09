// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveCameraFeed } from "@/lib/cameras/feed-resolver";

const camera = { streamUrl: null, snapshotUrl: null, usagePermission: "unknown", sourcePageUrl: "https://www.surftotal.com/camaras-report/grande-porto-douro-litoral/matosinhos-hd" };
afterEach(() => vi.unstubAllGlobals());
describe("bounded provider preview resolution", () => {
  it("uses configured media without requesting any server-side URL", async () => {
    const request = vi.fn(); vi.stubGlobal("fetch", request);
    expect(await resolveCameraFeed({ ...camera, streamUrl: "https://example.test/live.m3u8" })).toMatchObject({ kind: "video", origin: "configured" });
    expect(await resolveCameraFeed({ ...camera, snapshotUrl: "https://example.test/frame.jpg" })).toMatchObject({ kind: "image" });
    expect(request).not.toHaveBeenCalled();
  });
  it("resolves on demand, forbids redirects and never caches tokens", async () => {
    const request = vi.fn().mockResolvedValueOnce(new Response('<source src="https://stream.surftotal.com/test/live.m3u8?token=first">'))
      .mockResolvedValueOnce(new Response('<source src="https://stream.surftotal.com/test/live.m3u8?token=second">'));
    vi.stubGlobal("fetch", request);
    expect((await resolveCameraFeed(camera)).url).toContain("token=first");
    expect((await resolveCameraFeed(camera)).url).toContain("token=second");
    expect(request.mock.calls[0][1]).toMatchObject({ redirect: "error", cache: "no-store" });
  });
  it("rejects unsupported pages and denied sources before fetching", async () => {
    const request = vi.fn(); vi.stubGlobal("fetch", request);
    await expect(resolveCameraFeed({ ...camera, sourcePageUrl: "http://127.0.0.1/secret" })).rejects.toThrow();
    await expect(resolveCameraFeed({ ...camera, usagePermission: "denied" })).rejects.toThrow();
    expect(request).not.toHaveBeenCalled();
  });
  it("bounds provider responses and handles failure without declaring the camera offline", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("x".repeat(2_000_001))));
    await expect(resolveCameraFeed(camera)).rejects.toThrow(/tamanho/);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<h1>Sem leitor</h1>")));
    await expect(resolveCameraFeed(camera)).rejects.toThrow(/não confirma/);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network")));
    await expect(resolveCameraFeed(camera)).rejects.toThrow(/consultar/);
  });
});

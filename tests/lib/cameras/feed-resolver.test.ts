// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveCameraFeed } from "@/lib/cameras/feed-resolver";

const camera = { streamUrl: null, snapshotUrl: null, usagePermission: "unknown", sourcePageUrl: "https://www.surftotal.com/camaras-report/grande-porto-douro-litoral/matosinhos-hd" };
afterEach(() => vi.unstubAllGlobals());
describe("bounded provider preview resolution", () => {
  it("resolves the current NetMadeira page without relaying or downloading media", async () => {
    const request = vi.fn().mockResolvedValueOnce(new Response('<div class="iframe-wrapper"><iframe src="https://www.youtube.com/embed/abcDEF123_-"></iframe></div>'));
    vi.stubGlobal("fetch", request);
    const result = await resolveCameraFeed({ ...camera, sourcePageUrl: "https://www.netmadeira.com/webcams/show/netmadeira/ponta-do-sol" });
    expect(result.kind).toBe("embed");
    expect(request).toHaveBeenCalledTimes(1);
    expect(request.mock.calls[0][0].toString()).toBe("https://www.netmadeira.com/webcams-madeira/ponta-do-sol");
    expect(request.mock.calls[0][1]).toMatchObject({ redirect: "error", cache: "no-store" });
  });
  const beachcam = { ...camera, sourcePageUrl: "https://beachcam.meo.pt/livecams/figueira-da-foz-tamargueira/" };
  const beachcamHtml = '<div data-video-url="https://video-auth1.iol.pt/auth-beachcam/bcfigueiradois/playlist.m3u8"></div>';
  it("obtains the public player's temporary authorization before returning a Beachcam URL", async () => {
    const token = "public-signature+with/slashes==";
    const request = vi.fn().mockResolvedValueOnce(new Response(beachcamHtml)).mockResolvedValueOnce(new Response(token));
    vi.stubGlobal("fetch", request);
    const result = await resolveCameraFeed(beachcam);
    expect(new URL(result.url).searchParams.get("wmsAuthSign")).toBe(token);
    expect(request.mock.calls[1][0]).toBe("https://beachcam.meo.pt/api/video-token");
    expect(request.mock.calls[1][1]).toMatchObject({ redirect: "error", cache: "no-store" });
    expect(request).toHaveBeenCalledTimes(2);
  });
  it("renews signatures on every preview, including configured IOL URLs", async () => {
    const request = vi.fn().mockResolvedValueOnce(new Response("first-public-signature")).mockResolvedValueOnce(new Response("second-public-signature"));
    vi.stubGlobal("fetch", request);
    const configured = { ...beachcam, streamUrl: "https://video-auth1.iol.pt/auth-beachcam/bcfigueiradois/playlist.m3u8?wmsAuthSign=old" };
    expect(new URL((await resolveCameraFeed(configured)).url).searchParams.get("wmsAuthSign")).toBe("first-public-signature");
    expect(new URL((await resolveCameraFeed(configured)).url).searchParams.get("wmsAuthSign")).toBe("second-public-signature");
  });
  it("uses the fallback access endpoint exposed by the public player", async () => {
    const request = vi.fn().mockResolvedValueOnce(new Response(beachcamHtml)).mockResolvedValueOnce(new Response("unavailable", { status: 503 })).mockResolvedValueOnce(new Response("fallback-public-signature"));
    vi.stubGlobal("fetch", request);
    expect(new URL((await resolveCameraFeed(beachcam)).url).searchParams.get("wmsAuthSign")).toBe("fallback-public-signature");
    expect(request.mock.calls[2][0]).toBe("https://beachcam.meo.pt/api/livecam/access");
  });
  it("does not return an unusable unsigned URL when authorization fails", async () => {
    const request = vi.fn().mockResolvedValueOnce(new Response(beachcamHtml)).mockResolvedValue(new Response("denied", { status: 403 }));
    vi.stubGlobal("fetch", request);
    await expect(resolveCameraFeed(beachcam)).rejects.toThrow(/autorização temporária/);
  });
  it("rejects malformed or oversized token responses", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response(beachcamHtml)).mockImplementation(async () => new Response("<html>not a signature</html>")));
    await expect(resolveCameraFeed(beachcam)).rejects.toThrow(/autorização temporária/);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response(beachcamHtml)).mockResolvedValueOnce(new Response("a".repeat(8193))));
    await expect(resolveCameraFeed(beachcam)).rejects.toThrow(/tamanho/);
  });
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
  it("explains an explicit unavailability notice from the provider", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<h4>Pedimos desculpa câmara temporariamente indisponível</h4>")));
    await expect(resolveCameraFeed(camera)).rejects.toThrow(/O fornecedor indica/);
  });
});

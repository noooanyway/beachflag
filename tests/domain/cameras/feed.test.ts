import { describe, expect, it } from "vitest";
import { classifyFeed, extractProviderFeed, providerPage, safePreviewUrl, type FeedSignals } from "@/domain/cameras/feed";
import { MockFlagVisionProvider, visionDisplay } from "@/domain/ml/vision";

const signals: FeedSignals = { now: 1_000_000, lastProgressAt: 999_000, paused: false, hasFrame: true, isLive: true, programDateTime: null };
describe("camera playback diagnostics", () => {
  it("does not claim that a page or loaded frame is a live transmission", () => {
    expect(classifyFeed({ ...signals, hasFrame: false }).status).toBe("loading");
    expect(classifyFeed({ ...signals, lastProgressAt: null }).status).toBe("stalled");
    expect(classifyFeed({ ...signals, isLive: null }).label).toBe("Vídeo em reprodução");
  });
  it("distinguishes paused, stalled and failed playback", () => {
    expect(classifyFeed({ ...signals, paused: true }).status).toBe("paused");
    expect(classifyFeed({ ...signals, lastProgressAt: 980_000 }).status).toBe("stalled");
    expect(classifyFeed({ ...signals, error: true }).status).toBe("error");
  });
  it("reports a delayed program timestamp without treating playback progress as freshness", () => {
    expect(classifyFeed({ ...signals, programDateTime: 800_000 }).status).toBe("delayed");
    expect(classifyFeed({ ...signals, programDateTime: 990_000 }).status).toBe("playing");
  });
});

describe("provider player extraction", () => {
  const surf = "https://www.surftotal.com/camaras-report/grande-porto-douro-litoral/matosinhos-hd";
  const meo = "https://beachcam.meo.pt/livecams/praia-de-carcavelos/";
  it("extracts public HLS links with temporary query parameters", () => {
    expect(extractProviderFeed(surf, '<video><source src="https://stream.surftotal.com/portugal/matosinhos/index.m3u8?token=test&amp;time=123"></video>')).toBe("https://stream.surftotal.com/portugal/matosinhos/index.m3u8?token=test&time=123");
    expect(extractProviderFeed(meo, '<div data-video-url="https://video-auth1.iol.pt/auth-beachcam/carcavelos/playlist.m3u8"></div>')).toContain("video-auth1.iol.pt");
  });
  it.each(["http://127.0.0.1/", "https://www.surftotal.com.evil.test/camaras-report/a/b", "https://www.surftotal.com/camaras-report/a/b?target=localhost", "https://u:p@beachcam.meo.pt/livecams/a/", "https://beachcam.meo.pt/login/"])("rejects arbitrary page %s", (url) => expect(providerPage(url)).toBeNull());
  it("rejects unexpected media hosts and executable protocols", () => {
    expect(extractProviderFeed(surf, '<source src="https://evil.test/live.m3u8">')).toBeNull();
    expect(extractProviderFeed(surf, '<source src="https://stream.surftotal.com@evil.test/live.m3u8">')).toBeNull();
    expect(safePreviewUrl("javascript:alert(1)")).toBeNull();
    expect(safePreviewUrl("https://u:p@stream.example/live")).toBeNull();
  });
});

describe("future vision output", () => {
  it("returns unknown with zero confidence from the mock", async () => {
    const result = await new MockFlagVisionProvider().analyze({ cameraId: "camera", imageUrl: "/frame.png", capturedAt: new Date(0) });
    expect(result).toMatchObject({ flagColor: "unknown", confidence: 0, simulated: true });
  });
  it("expires stored observations and never presents mocks as detections", () => {
    const observation = { observedAt: new Date(990_000), flagColor: "red", confidence: 0.9, simulated: false };
    expect(visionDisplay(null, 1_000_000).label).toBe("Sem análise ML");
    expect(visionDisplay(observation, 1_000_000).stale).toBe(false);
    expect(visionDisplay(observation, 1_200_000).stale).toBe(true);
    expect(visionDisplay({ ...observation, simulated: true }, 1_000_000).simulated).toBe(true);
    expect(visionDisplay({ ...observation, observedAt: new Date(2_000_000) }, 1_000_000).stale).toBe(true);
  });
});

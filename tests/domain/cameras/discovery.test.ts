import { describe, expect, it } from "vitest";
import { cameraDiscoverySchema, canonicalCameraUrl, matchCameraBeach, normalizeCameraName, suggestCameraBeaches, type DiscoveredCamera } from "@/domain/cameras/discovery";
import manifest from "@/data/camera-sources.json";

const beach = { id: "bar", name: "Praia da Barra", municipality: "Ílhavo", latitude: 40.64, longitude: -8.75 };
const source: DiscoveredCamera = { name: "Praia da Barra", provider: "MEO Beachcam", sourcePageUrl: "https://beachcam.meo.pt/livecams/praia-da-barra/", latitude: 40.64, longitude: -8.75, region: "centro" };
describe("camera discovery matching", () => {
  it("validates the collected manifest and unique canonical URLs", () => {
    const data = cameraDiscoverySchema.parse(manifest);
    expect(new Set(data.sources.map((s) => canonicalCameraUrl(s.sourcePageUrl))).size).toBe(data.sources.length);
    expect(data.indexes.reduce((sum, index) => sum + index.count, 0)).toBe(data.sources.length);
  });
  it("normalizes accents and technical qualifiers while preserving directions", () => {
    expect(normalizeCameraName("Praia da Âncora | Estática HD")).toBe("ancora");
    expect(normalizeCameraName("Praia Grande | Norte")).toBe("grande norte");
  });
  it("matches whole names with compatible coordinates", () => expect(matchCameraBeach(source, [beach])?.id).toBe(beach.id));
  it("excludes inland/fluvial sources even with matching names and coordinates", () => {
    expect(matchCameraBeach({ ...source, name: "Praia Fluvial da Barra" }, [beach])).toBeNull();
    expect(suggestCameraBeaches({ ...source, name: "Praia Fluvial da Barra" }, [beach])).toEqual([]);
    const cabril = cameraDiscoverySchema.parse(manifest).sources.find((s) => s.sourcePageUrl.endsWith("/praia-fluvial-do-cabril/"))!;
    expect(matchCameraBeach(cabril, [{ ...beach, name: "Cabril", municipality: "Pedrógão Grande", latitude: cabril.latitude!, longitude: cabril.longitude! }])).toBeNull();
  });
  it("blocks the documented Boaventura homonym mismatch on Madeira", () => {
    const camera = cameraDiscoverySchema.parse(manifest).sources.find((s) => s.sourcePageUrl.endsWith("/netmadeira/boaventura"))!;
    const wrong = { ...beach, name: "Boaventura", municipality: "SANTA CRUZ", latitude: 32.68328, longitude: -16.79456 };
    expect(matchCameraBeach(camera, [wrong])).toBeNull();
    expect(suggestCameraBeaches(camera, [wrong])).toEqual([]);
    expect(matchCameraBeach({ ...camera, sourcePageUrl: "https://www.netmadeira.com/webcams-madeira/boaventura" }, [wrong])).toBeNull();
  });
  it("applies a documented alias only within its distance and municipality limits", () => {
    const luz = cameraDiscoverySchema.parse(manifest).sources.find((s) => s.sourcePageUrl === "https://beachcam.meo.pt/livecams/praia-da-luz/")!;
    const target = { ...beach, id: "luz", name: "Luz (Lagos)", municipality: "LAGOS", latitude: luz.latitude!, longitude: luz.longitude! };
    expect(matchCameraBeach(luz, [target])?.id).toBe("luz");
    expect(matchCameraBeach(luz, [{ ...target, municipality: "Outro concelho" }])).toBeNull();
    expect(matchCameraBeach(luz, [{ ...target, latitude: 38 }])).toBeNull();
    expect(matchCameraBeach(luz, [target, { ...target, id: "duplicate" }])).toBeNull();
    expect(matchCameraBeach({ ...luz, latitude: null, longitude: null }, [target])).toBeNull();
  });
  it("rejects same-name beaches far away", () => expect(matchCameraBeach(source, [{ ...beach, latitude: 32 }])).toBeNull());
  it("does not suggest a same-name beach hundreds of kilometres away", () => {
    expect(suggestCameraBeaches(source, [{ ...beach, latitude: 32 }])).toEqual([]);
  });
  it("restricts suggestions to the provider region when coordinates are absent", () => {
    const camera = { ...source, name: "Baía", provider: "NetMadeira" as const, latitude: null, longitude: null, region: "Madeira" };
    const madeira = { ...beach, id: "madeira", name: "Baía", latitude: 32.65, longitude: -16.9 };
    expect(suggestCameraBeaches(camera, [{ ...beach, name: "Baía" }, madeira]).map((row) => row.beach.id)).toEqual(["madeira"]);
    expect(suggestCameraBeaches({ ...source, latitude: null, longitude: null }, [beach])).toEqual([]);
  });
  it("does not assign ambiguous beaches", () => expect(matchCameraBeach(source, [beach, { ...beach, id: "other" }])).toBeNull());
  it("keeps nearby beaches as suggestions without assigning them", () => {
    expect(matchCameraBeach({ ...source, name: "São Jacinto | Barra" }, [beach])).toBeNull();
    expect(suggestCameraBeaches({ ...source, name: "Panorama" }, [beach])).toHaveLength(1);
  });
  it("does not mistake a panorama spanning north and south for just the north beach", () => {
    expect(matchCameraBeach({ ...source, name: "Praia Canide NORTE | SUL" }, [{ ...beach, name: "Canide Norte" }])).toBeNull();
  });
  it("uses the Surftotal region to avoid assigning Praia Grande to the Azores", () => {
    expect(matchCameraBeach({ ...source, name: "Praia Grande HD", provider: "Surftotal", latitude: null, longitude: null, region: "sintra" }, [{ ...beach, name: "Praia Grande", municipality: "Praia da Vitória", longitude: -27 }])).toBeNull();
  });
  it("does not assign a Madeira camera to inland Rabaçal", () => {
    expect(matchCameraBeach({ ...source, name: "Rabaçal", provider: "NetMadeira", latitude: null, longitude: null, region: "Madeira" }, [{ ...beach, name: "Rabaçal", municipality: "Valpaços" }])).toBeNull();
  });
  it("requires geography when coordinates are missing", () => expect(matchCameraBeach({ ...source, latitude: null, longitude: null }, [beach])).toBeNull());
  it("deduplicates equivalent http/https and trailing slashes", () => {
    expect(canonicalCameraUrl("http://beachcam.meo.pt/livecams/barra/#x")).toBe(canonicalCameraUrl("https://beachcam.meo.pt/livecams/barra"));
  });
});

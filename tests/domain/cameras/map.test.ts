import { describe, expect, it } from "vitest";
import { buildCameraMapItems, cameraMapRegion, filterCameraMapItems, type CameraMapRecord } from "@/domain/cameras/map";
import { cameraLocationSchema } from "@/domain/cameras/location";
import { createAdminCameraSchema } from "@/domain/admin/validation";

const source = { name: "Câmara Descoberta", provider: "Fornecedor", sourcePageUrl: "https://example.com/camera/", latitude: 38.71, longitude: -9.21 };
const camera: CameraMapRecord = { id: "camera", name: "Câmara Nazaré", provider: "Fornecedor", sourcePageUrl: "https://example.com/camera",
  latitude: null, longitude: null, locationVerified: false, locationNotes: null, catalogueStatus: "candidate", flagVisibility: "unknown", usagePermission: "unknown",
  isActive: false, mode: "unknown", streamUrl: null, snapshotUrl: null, notes: null, lastSnapshotAt: null,
  beach: { name: "Praia", municipality: "Nazaré", latitude: 38.7, longitude: -9.2 }, _count: { snapshots: 0 } };
describe("mapa administrativo de câmaras", () => {
  it("combina os registos e o catálogo sem duplicar páginas e conserva fontes por associar", () => {
    const items = buildCameraMapItems([camera], [source, source, { ...source, sourcePageUrl: "https://example.com/other", latitude: null, longitude: null }]);
    expect(items).toHaveLength(2); expect(items[0]).toMatchObject({ cameraId: "camera", precision: "provider", latitude: 38.71 });
    expect(items[1]).toMatchObject({ cameraId: null, precision: "missing", latitude: null, status: "unregistered" });
  });
  it("prioriza a posição própria, sem confirmar automaticamente coordenadas manuais", () => {
    expect(buildCameraMapItems([{ ...camera, latitude: 38.8, longitude: -9.3 }], [source])[0]).toMatchObject({ precision: "manual", latitude: 38.8 });
    expect(buildCameraMapItems([{ ...camera, latitude: 38.8, longitude: -9.3, locationVerified: true }], [source])[0].precision).toBe("confirmed");
  });
  it("usa a praia apenas como aproximação e nunca inventa coordenadas", () => {
    expect(buildCameraMapItems([camera], [])[0]).toMatchObject({ precision: "beach", latitude: 38.7 });
    expect(buildCameraMapItems([{ ...camera, beach: { ...camera.beach, latitude: NaN } }], [])[0]).toMatchObject({ precision: "missing", latitude: null, longitude: null });
  });
  it("não posiciona uma fonte na praia cuja associação foi documentada como errada", () => {
    expect(buildCameraMapItems([{ ...camera, sourcePageUrl: "https://www.netmadeira.com/webcams/show/netmadeira/boaventura" }], [])[0]).toMatchObject({ precision: "missing", latitude: null, longitude: null });
  });
  it("filtra acentos, fornecedor, região, registo e precisão", () => {
    const items = buildCameraMapItems([camera], [source]);
    const filters = { query: "nazare", provider: "Fornecedor", status: "candidate", precision: "provider", region: "continent", scope: "registered" };
    expect(filterCameraMapItems(items, filters)).toHaveLength(1);
    expect(filterCameraMapItems(items, { ...filters, scope: "discovered" })).toHaveLength(0);
  });
  it.each([[38.7, -9.2, "continent"], [38, -28, "azores"], [32.7, -16.9, "madeira"], [0, 0, "other"], [null, null, "missing"]] as const)("classifica região %s %s", (latitude, longitude, region) => {
    expect(cameraMapRegion({ latitude, longitude })).toBe(region);
  });
  it("preserva observações ML simuladas como simuladas e nunca divulga URLs de vídeo", () => {
    const item = buildCameraMapItems([{ ...camera, streamUrl: "https://example.com/video?token=private", mlObservations: [{ flagColor: "red", confidence: 0.9, observedAt: new Date(), rawPayload: { modelVersion: "mock-v1" } }] }], [])[0];
    expect(item.vision?.simulated).toBe(true); expect(JSON.stringify(item)).not.toContain("token=private");
  });
});
describe("posição física da câmara", () => {
  it.each([{ latitude: 38 }, { longitude: -9 }, { locationVerified: true }, { latitude: 91, longitude: 0 }, { latitude: 0, longitude: -181 }, { latitude: Infinity, longitude: 0 }])("recusa posição incompleta/inválida %j", (value) => {
    expect(cameraLocationSchema.safeParse(value).success).toBe(false);
    expect(createAdminCameraSchema.safeParse({ name: "Câmara", beachId: "beach", ...value }).success).toBe(false);
  });
  it("permite limpar coordenadas e confirmações e aceita zero como coordenada", () => {
    expect(cameraLocationSchema.safeParse({ latitude: null, longitude: null, locationVerified: false }).success).toBe(true);
    expect(cameraLocationSchema.safeParse({ latitude: 0, longitude: 0, locationVerified: true }).success).toBe(true);
  });
});

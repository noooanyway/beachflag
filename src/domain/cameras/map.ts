import { cameraAssociationExclusion } from "./discovery";

export type CameraPrecision = "confirmed" | "manual" | "provider" | "beach" | "missing";
export const CAMERA_MAP_STATUS_LABELS: Record<string, string> = {
  candidate: "Por analisar", reviewing: "Em análise", validated: "Validada", discarded: "Descartada", unregistered: "Por associar",
};
export const CAMERA_PRECISION_LABELS: Record<CameraPrecision, string> = {
  confirmed: "Posição física confirmada", manual: "Coordenadas manuais por confirmar",
  provider: "Ponto do fornecedor por confirmar", beach: "Aproximação pela praia", missing: "Sem coordenadas",
};
export interface CameraMapItem {
  id: string; cameraId: string | null; name: string; provider: string; sourcePageUrl: string | null;
  beachName: string | null; municipality: string | null; latitude: number | null; longitude: number | null;
  precision: CameraPrecision; status: string; flagVisibility: string; usagePermission: string;
  isActive: boolean; mode: string; hasVideo: boolean; hasImage: boolean; sampleCount: number;
  lastSnapshotAt: string | null; notes: string | null; locationNotes: string | null;
  vision?: { flagColor: string; confidence: number; observedAt: string; modelVersion: string | null; simulated: boolean } | null;
}
export interface CameraMapRecord {
  id: string; name: string; provider: string | null; sourcePageUrl: string | null;
  latitude: number | null; longitude: number | null; locationVerified: boolean; locationNotes: string | null;
  catalogueStatus: string; flagVisibility: string; usagePermission: string; isActive: boolean; mode: string;
  streamUrl: string | null; snapshotUrl: string | null; notes: string | null; lastSnapshotAt: Date | null;
  beach: { name: string; municipality: string | null; latitude: number; longitude: number };
  _count: { snapshots: number };
  mlObservations?: Array<{ flagColor: string; confidence: number; observedAt: Date; rawPayload: unknown }>;
}
export interface CameraMapSource { name: string; provider: string; sourcePageUrl: string; latitude: number | null; longitude: number | null }
function key(url: string | null) { return url?.trim().replace(/\/$/, "") ?? null; }
export function validCameraPoint(latitude: number | null, longitude: number | null) {
  return latitude !== null && longitude !== null && Number.isFinite(latitude) && Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180;
}
export function buildCameraMapItems(cameras: CameraMapRecord[], sources: CameraMapSource[]): CameraMapItem[] {
  const sourceByUrl = new Map(sources.map((source) => [key(source.sourcePageUrl), source]));
  const linked = new Set(cameras.map((camera) => key(camera.sourcePageUrl)).filter(Boolean));
  const items = cameras.map((camera): CameraMapItem => {
    const source = sourceByUrl.get(key(camera.sourcePageUrl));
    const manual = validCameraPoint(camera.latitude, camera.longitude);
    const provider = source && validCameraPoint(source.latitude, source.longitude);
    const beach = !cameraAssociationExclusion(camera.sourcePageUrl) && validCameraPoint(camera.beach.latitude, camera.beach.longitude);
    const point = manual ? camera : provider ? source : beach ? camera.beach : null;
    const observation = camera.mlObservations?.[0];
    const raw = observation?.rawPayload && typeof observation.rawPayload === "object" && !Array.isArray(observation.rawPayload) ? observation.rawPayload as Record<string, unknown> : null;
    const modelVersion = typeof raw?.modelVersion === "string" ? raw.modelVersion : null;
    return { id: camera.id, cameraId: camera.id, name: camera.name, provider: camera.provider ?? "Sem fornecedor",
      sourcePageUrl: camera.sourcePageUrl, beachName: camera.beach.name, municipality: camera.beach.municipality,
      latitude: point?.latitude ?? null, longitude: point?.longitude ?? null,
      precision: manual ? camera.locationVerified ? "confirmed" : "manual" : provider ? "provider" : beach ? "beach" : "missing",
      status: camera.catalogueStatus, flagVisibility: camera.flagVisibility, usagePermission: camera.usagePermission,
      isActive: camera.isActive, mode: camera.mode, hasVideo: Boolean(camera.streamUrl), hasImage: Boolean(camera.snapshotUrl),
      sampleCount: camera._count.snapshots, lastSnapshotAt: camera.lastSnapshotAt?.toISOString() ?? null,
      notes: camera.notes, locationNotes: camera.locationNotes,
      vision: observation ? { flagColor: observation.flagColor, confidence: observation.confidence, observedAt: observation.observedAt.toISOString(), modelVersion,
        simulated: raw?.simulated === true || Boolean(modelVersion && /^(mock|demo|simulat)/i.test(modelVersion)) } : null };
  });
  const seen = new Set<string>();
  for (const source of sources) {
    const url = key(source.sourcePageUrl)!;
    if (linked.has(url) || seen.has(url)) continue;
    seen.add(url);
    const valid = validCameraPoint(source.latitude, source.longitude);
    items.push({ id: `source:${url}`, cameraId: null, name: source.name, provider: source.provider,
      sourcePageUrl: source.sourcePageUrl, beachName: null, municipality: null,
      latitude: valid ? source.latitude : null, longitude: valid ? source.longitude : null,
      precision: valid ? "provider" : "missing", status: "unregistered", flagVisibility: "unknown", usagePermission: "unknown",
      isActive: false, mode: "unknown", hasVideo: false, hasImage: false, sampleCount: 0, lastSnapshotAt: null, notes: null, locationNotes: null });
  }
  return items;
}
export function cameraMapRegion(point: Pick<CameraMapItem, "latitude" | "longitude">) {
  if (!validCameraPoint(point.latitude, point.longitude)) return "missing";
  const lat = point.latitude!, lon = point.longitude!;
  if (lat >= 36 && lat <= 41 && lon >= -32 && lon <= -24) return "azores";
  if (lat >= 30 && lat <= 34 && lon >= -18 && lon <= -15) return "madeira";
  if (lat >= 36 && lat <= 43 && lon >= -10 && lon <= -6) return "continent";
  return "other";
}
export function filterCameraMapItems(items: CameraMapItem[], filters: { query: string; provider: string; status: string; precision: string; region: string; scope: string }) {
  const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const query = normalize(filters.query.trim());
  return items.filter((item) => (!query || normalize([item.name, item.beachName, item.municipality, item.provider].join(" ")).includes(query)) &&
    (!filters.provider || item.provider === filters.provider) && (!filters.status || item.status === filters.status) &&
    (!filters.precision || item.precision === filters.precision) && (!filters.region || cameraMapRegion(item) === filters.region) &&
    (!filters.scope || (filters.scope === "registered" ? Boolean(item.cameraId) : !item.cameraId)));
}

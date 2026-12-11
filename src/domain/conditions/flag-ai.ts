import { z } from "zod";
import { calculateDistanceMeters, type Coordinates } from "@/lib/geo/distance";
import { normalizePlace, utcInstant } from "./official";

export interface FlagAiObservation { temperature: number; pressure: number | null; station: string; stationDistanceKm: number; observedAt: number; collectedAt: number; source: string }
export function flagAiBaseUrl(value: string | undefined) {
  if (!value?.trim()) return null;
  try {
    const url = new URL(value);
    // Explicit, local read-only bridge. Never accept a destination from a query string.
    if (url.protocol !== "http:" || !["127.0.0.1", "localhost"].includes(url.hostname) || url.username || url.password || url.search || url.hash || url.pathname !== "/") return null;
    return url;
  } catch { return null; }
}
export function parseFlagAiObservation(input: unknown, waterCode: string, beach: Coordinates & { municipality: string | null }, now: number): FlagAiObservation | null {
  const observed = z.object({ temperatura_c: z.number().min(-40).max(60), pressao_hpa: z.number().min(850).max(1100).optional(),
    validade: z.string(), recolha: z.string(), estacao: z.string().min(1).max(150), distancia_km: z.number().min(0).max(25),
    tipo: z.literal("observacao"), fonte: z.string().url().max(2048), estado: z.literal("Dados disponíveis") });
  const entry = z.object({ id: z.string(), municipio: z.string(), latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180), observacao_meteorologica: observed.nullable() });
  const body = z.object({ consulta_utc: z.string(), praias: z.array(z.unknown()).max(100) }).safeParse(input);
  if (!body.success || !/^PT[A-Z0-9]{4}$/.test(waterCode)) return null;
  const queriedAt = utcInstant(body.data.consulta_utc);
  if (!Number.isFinite(queriedAt) || queriedAt > now + 60_000 || now - queriedAt > 10 * 60_000) return null;
  const rows = body.data.praias.map((value) => entry.safeParse(value)).filter((row) => row.success && row.data.id === `pt-${waterCode.toLowerCase()}`);
  if (rows.length !== 1 || !rows[0].success) return null;
  const data = rows[0].data;
  if (!beach.municipality || normalizePlace(data.municipio) !== normalizePlace(beach.municipality) || calculateDistanceMeters(data, beach) > 1000 || !data.observacao_meteorologica) return null;
  const observation = data.observacao_meteorologica;
  const observedAt = utcInstant(observation.validade); const collectedAt = utcInstant(observation.recolha);
  const source = new URL(observation.fonte);
  if (source.protocol !== "https:" || !(source.hostname === "ipma.pt" || source.hostname.endsWith(".ipma.pt")) || source.username || source.password || source.port) return null;
  if (!Number.isFinite(observedAt) || !Number.isFinite(collectedAt) || observedAt > now + 60_000 || now - observedAt > 2 * 3600_000 || collectedAt > now + 60_000 || now - collectedAt > 3 * 3600_000 || collectedAt < observedAt) return null;
  return { temperature: observation.temperatura_c, pressure: observation.pressao_hpa ?? null, station: observation.estacao,
    stationDistanceKm: observation.distancia_km, observedAt, collectedAt, source: source.toString() };
}

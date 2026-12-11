import { z } from "zod";
import { calculateDistanceMeters, type Coordinates } from "@/lib/geo/distance";

export const normalizePlace = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/\s+/g, " ");
const districtMunicipalities: Record<string, string[]> = {
  VCT: ["Caminha", "Viana do Castelo"], BRG: ["Esposende"],
  PTO: ["Porto", "Matosinhos", "Vila Nova de Gaia", "Vila do Conde", "Póvoa de Varzim"],
  AVR: ["Aveiro", "Espinho", "Ílhavo", "Murtosa", "Ovar", "Vagos"],
  CBR: ["Cantanhede", "Figueira da Foz", "Mira"],
  LRA: ["Alcobaça", "Caldas da Rainha", "Leiria", "Marinha Grande", "Nazaré", "Óbidos", "Peniche", "Pombal"],
  LSB: ["Cascais", "Lisboa", "Loures", "Lourinhã", "Mafra", "Oeiras", "Sintra", "Torres Vedras", "Vila Franca de Xira"],
  STB: ["Alcochete", "Almada", "Barreiro", "Grândola", "Moita", "Montijo", "Santiago do Cacém", "Seixal", "Sesimbra", "Setúbal", "Sines"],
  BJA: ["Odemira"],
  FAR: ["Albufeira", "Alcoutim", "Aljezur", "Castro Marim", "Faro", "Lagoa", "Lagos", "Loulé", "Olhão", "Portimão", "Silves", "Tavira", "Vila do Bispo", "Vila Real de Santo António"]
};
export function warningAreas(municipality: string | null, point: Coordinates): string[] {
  if (point.latitude >= 36 && point.latitude <= 40.5 && point.longitude >= -32 && point.longitude <= -24) {
    return [point.longitude < -30 ? "AOC" : point.longitude < -26 ? "ACE" : "AOR"];
  }
  if (point.latitude >= 32 && point.latitude <= 33.5 && point.longitude >= -17.5 && point.longitude <= -16) {
    // Do not guess a north/south/mountain warning zone from a nearby city.
    return normalizePlace(municipality ?? "") === "porto santo" ? ["MPS"] : ["MCN", "MCS", "MRM"];
  }
  if (point.longitude < -10 || point.longitude > -6 || point.latitude < 36 || point.latitude > 43) return [];
  return Object.entries(districtMunicipalities).filter(([, names]) => names.some((name) => normalizePlace(name) === normalizePlace(municipality ?? ""))).map(([code]) => code);
}

export const WARNING_REGION_NAMES: Record<string, string> = {
  VCT: "Viana do Castelo", BRG: "Braga", PTO: "Porto", AVR: "Aveiro", CBR: "Coimbra", LRA: "Leiria", LSB: "Lisboa", STB: "Setúbal", BJA: "Beja", FAR: "Faro",
  AOC: "Açores — grupo ocidental", ACE: "Açores — grupo central", AOR: "Açores — grupo oriental", MPS: "Porto Santo", MCN: "Madeira — costa norte", MCS: "Madeira — costa sul", MRM: "Madeira — regiões montanhosas"
};
// IPMA describes its offset-free warning timestamps as UTC, including summer.
export function utcInstant(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?$/.test(value)) return NaN;
  const day = value.slice(0, 10);
  const midnight = Date.parse(`${day}T00:00:00Z`);
  if (!Number.isFinite(midnight) || new Date(midnight).toISOString().slice(0, 10) !== day || Number(value.slice(11, 13)) > 23 || Number(value.slice(14, 16)) > 59 || Number(value.slice(17, 19)) > 59) return NaN;
  return Date.parse(/(?:Z|[+-]\d{2}:\d{2})$/.test(value) ? value : `${value}Z`);
}
const warningSchema = z.object({ text: z.string().max(5000), awarenessTypeName: z.string().max(150), idAreaAviso: z.string().max(5),
  startTime: z.string(), endTime: z.string(), awarenessLevelID: z.enum(["green", "yellow", "orange", "red"]) });
export interface OfficialWarning { region: string; type: string; text: string; level: "yellow" | "orange" | "red"; startsAt: number; endsAt: number }
export interface WarningSummary { state: "available" | "unavailable" | "unmapped"; regions: string[]; warnings: OfficialWarning[] }
export function parseWarnings(input: unknown, areas: string[], now: number): WarningSummary {
  const regions = areas.map((area) => WARNING_REGION_NAMES[area] ?? area);
  if (!areas.length) return { state: "unmapped", regions, warnings: [] };
  const parsed = z.array(warningSchema).max(1000).safeParse(input);
  if (!parsed.success) return { state: "unavailable", regions, warnings: [] };
  const rows = parsed.data.filter((row) => areas.includes(row.idAreaAviso) && utcInstant(row.endTime) > now && utcInstant(row.startTime) <= now + 72 * 3600_000 && utcInstant(row.endTime) > utcInstant(row.startTime));
  // Missing/stale regional rows are not evidence of an absence of warnings.
  if (areas.some((area) => !rows.some((row) => row.idAreaAviso === area))) return { state: "unavailable", regions, warnings: [] };
  const warnings = rows.filter((row) => row.awarenessLevelID !== "green").map((row) => ({
    region: WARNING_REGION_NAMES[row.idAreaAviso] ?? row.idAreaAviso, type: row.awarenessTypeName, text: row.text,
    level: row.awarenessLevelID as OfficialWarning["level"], startsAt: utcInstant(row.startTime), endsAt: utcInstant(row.endTime)
  })).sort((a, b) => ({ red: 3, orange: 2, yellow: 1 }[b.level] - { red: 3, orange: 2, yellow: 1 }[a.level]) || a.startsAt - b.startsAt);
  return { state: "available", regions, warnings };
}

const booleanValue = (value: unknown) => value === 1 ? true : value === 0 ? false : null;
const dateOnly = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value >= 946684800000 && value < 4102444800000 ? new Date(value).toISOString().slice(0, 10) : null;
const CLASSIFICATIONS: Record<number, string> = { 1: "Excelente", 2: "Boa", 3: "Aceitável", 4: "Má", 5: "Sem classificação", 6: "Identificada apenas nesta época balnear" };
const equipmentFields = { "Vigilância na época divulgada": "vigilancia", "Posto de socorros": "posto_socorros", "Sanitários": "sanitarios", "Duche": "duche", "Estacionamento": "estacionamento", "Apoio balnear": "apoio_balnear", "Praia acessível": "acessivel", "Cadeira anfíbia": "cadeira_anfibia", "Galardão Bandeira Azul": "bandeira_azul" };
export interface ApaBeachInformation {
  sourceUrl: string; waterCode: string | null; seasonStart: string | null; seasonEnd: string | null;
  classification: string | null; equipment: { label: string; available: boolean | null }[];
  cliffRisk: boolean | null; works: boolean | null;
  restriction: string | null;
}

export interface WaterAnalysis { result: string; sampledOn: string }
export function parseWaterAnalysis(html: string, now: number): WaterAnalysis | null {
  const marker = /Qualidade da água\s*<\/div>/i.exec(html);
  if (!marker) return null;
  const section = html.slice(marker.index + marker[0].length, marker.index + marker[0].length + 2500);
  const match = /class="title">\s*<p>([^<]{1,60})<\/p>\s*<\/div>\s*<div class="text">\s*(\d{1,2})\s+([a-zç]+),\s*(\d{4})\s*<\/div>/i.exec(section);
  if (!match || !/^[\p{L}\s-]+$/u.test(match[1])) return null;
  const months = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const month = months.indexOf(match[3].toLowerCase());
  if (month < 0) return null;
  const sampledOn = `${match[4]}-${String(month + 1).padStart(2, "0")}-${match[2].padStart(2, "0")}`;
  const timestamp = Date.parse(`${sampledOn}T00:00:00Z`);
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== sampledOn || timestamp > now || timestamp < 946684800000) return null;
  return { result: match[1].trim(), sampledOn };
}
export function parseApaInformation(input: unknown, officialCode: string): ApaBeachInformation | null {
  const parsed = z.object({ features: z.array(z.object({ attributes: z.record(z.string(), z.unknown()) })).length(1) }).safeParse(input);
  if (!parsed.success) return null;
  const row = parsed.data.features[0].attributes;
  if (String(row.codigo_praia) !== officialCode) return null;
  const code = typeof row.codigo_agua_balnear === "string" && /^PT[A-Z0-9]{4}$/.test(row.codigo_agua_balnear) ? row.codigo_agua_balnear : null;
  return { sourceUrl: `https://infoagua.apambiente.pt/pt/praias/praia-detalhe/${officialCode}`, waterCode: code,
    seasonStart: dateOnly(row.data_inicio_epoca_balnear), seasonEnd: dateOnly(row.data_fim_epoca_balnear),
    classification: typeof row.classificacao_agua_balnear === "number" ? CLASSIFICATIONS[row.classificacao_agua_balnear] ?? null : null,
    equipment: Object.entries(equipmentFields).map(([label, field]) => ({ label, available: booleanValue(row[field]) })),
    cliffRisk: booleanValue(row.risco_derrocada), works: booleanValue(row.obras_em_curso),
    restriction: typeof row.motivo_desacons_interdicao === "number" && row.motivo_desacons_interdicao > 0 && typeof row.motivo_desacons_interdicao_dsc === "string" && row.motivo_desacons_interdicao_dsc.trim()
      ? row.motivo_desacons_interdicao_dsc.trim().slice(0, 1000) : null };
}

export function seasonStatus(start: string | null, end: string | null, now: number, timezone: string) {
  if (!start || !end || end < start || start.slice(0, 4) !== end.slice(0, 4)) return "Calendário por confirmar";
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(now));
  if (today.slice(0, 4) !== start.slice(0, 4)) return "Sem calendário divulgado para o ano atual";
  return today < start ? "Época balnear ainda não iniciada" : today > end ? "Época balnear terminada" : "Dentro da época balnear divulgada";
}

export interface TideObservation { station: string; latitude: number; longitude: number; distanceMeters: number; observedAt: number; heightMeters: number }
export function nearestTideObservation(input: unknown, beach: Coordinates, now: number): TideObservation | null {
  const row = z.object({ geometry: z.object({ type: z.literal("Point"), coordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]) }), properties: z.object({ title: z.string().min(1).max(150), last_date_time: z.string().nullable(), last_sea_surface_height: z.number().min(-5).max(15).nullable() }) });
  const parsed = z.object({ features: z.array(z.unknown()).max(100), numberMatched: z.number().optional(), numberReturned: z.number().optional() }).safeParse(input);
  if (!parsed.success || (parsed.data.numberMatched !== undefined && parsed.data.numberMatched > parsed.data.features.length)) return null;
  return parsed.data.features.flatMap((feature) => {
    const station = row.safeParse(feature);
    if (!station.success) return [];
    const { geometry, properties } = station.data;
    const point = { latitude: geometry.coordinates[1], longitude: geometry.coordinates[0] };
    const observedAt = properties.last_date_time ? utcInstant(properties.last_date_time) : NaN;
    const distanceMeters = calculateDistanceMeters(beach, point);
    if (!Number.isFinite(observedAt) || observedAt > now + 60_000 || now - observedAt > 30 * 60_000 || distanceMeters > 30_000 || properties.last_sea_surface_height === null) return [];
    return [{ station: properties.title, ...point, distanceMeters, observedAt, heightMeters: properties.last_sea_surface_height }];
  }).sort((a, b) => a.distanceMeters - b.distanceMeters || b.observedAt - a.observedAt)[0] ?? null;
}

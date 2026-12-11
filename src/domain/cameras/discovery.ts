import { z } from "zod";
import associationRules from "@/data/camera-association-rules.json";
import associationExclusions from "@/data/camera-association-exclusions.json";

const sourceUrl = z.string().url().refine((value) => {
  const url = new URL(value);
  return url.protocol === "https:" && !url.username && !url.password && !url.search &&
    ["beachcam.meo.pt", "www.surftotal.com", "www.netmadeira.com"].includes(url.hostname);
});

export const cameraSourceSchema = z.object({
  name: z.string().trim().min(2).max(120),
  provider: z.enum(["MEO Beachcam", "Surftotal", "NetMadeira"]),
  sourcePageUrl: sourceUrl,
  latitude: z.number().min(-90).max(90).nullable(),
  longitude: z.number().min(-180).max(180).nullable(),
  region: z.string(),
});
export const cameraDiscoverySchema = z.object({
  discoveredAt: z.string().datetime(),
  indexes: z.array(z.object({ url: z.string().url(), count: z.number().int().positive() })),
  sources: z.array(cameraSourceSchema),
});
export type DiscoveredCamera = z.infer<typeof cameraSourceSchema>;
export interface DiscoveryBeach {
  id: string;
  name: string;
  municipality: string | null;
  latitude: number;
  longitude: number;
}

export function canonicalCameraUrl(value: string) {
  const url = new URL(value);
  url.protocol = "https:";
  url.hash = "";
  return url.toString().replace(/\/$/, "");
}

export function normalizeCameraName(name: string) {
  return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/\b(praia|de|da|do|das|dos|a|o|hd|estatica|panoramica)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
}

export function distanceToCamera(source: DiscoveredCamera, beach: DiscoveryBeach): number | null {
  if (source.latitude === null || source.longitude === null) return null;
  const rad = Math.PI / 180;
  const dLat = (beach.latitude - source.latitude) * rad;
  const dLon = (beach.longitude - source.longitude) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(source.latitude * rad) *
    Math.cos(beach.latitude * rad) * Math.sin(dLon / 2) ** 2;
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function compatibleCameraRegion(source: DiscoveredCamera, beach: DiscoveryBeach) {
  const mainlandMunicipalities: Record<string, string[]> = {
    minho: ["Caminha", "Viana do Castelo", "Esposende"],
    "grande-porto-douro-litoral": ["Póvoa de Varzim", "Vila do Conde", "Matosinhos", "Porto", "Vila Nova de Gaia", "Espinho"],
    aveiro: ["Ovar", "Aveiro", "Ílhavo", "Vagos", "Mira"],
    "figueira-da-foz": ["Figueira da Foz"], nazare: ["Nazaré"], peniche: ["Peniche"],
    "santa-cruz": ["Torres Vedras"], ericeira: ["Mafra"], sintra: ["Sintra"],
    "linha-de-cascais-estoril": ["Cascais", "Oeiras"], "costa-da-caparica": ["Almada"],
  };
  const municipality = normalizeCameraName(beach.municipality ?? "");
  if (source.provider === "NetMadeira" || source.region.toLowerCase() === "madeira") {
    return beach.latitude > 30 && beach.latitude < 34 && beach.longitude > -18 && beach.longitude < -15;
  }
  const municipalities = mainlandMunicipalities[source.region];
  if (municipalities) return municipalities.map(normalizeCameraName).includes(municipality);
  if (source.region === "alentejo-algarve") return beach.latitude >= 36.9 && beach.latitude < 38.6 && beach.longitude > -10;
  return false;
}

// Suggestions are never assignments. Automatic matching requires the entire beach
// name (not a substring of a word), a unique result and compatible coordinates.
export function suggestCameraBeaches(source: DiscoveredCamera, beaches: DiscoveryBeach[]) {
  if (/\bfluvial\b/i.test(normalizeCameraName(source.name))) return [];
  if (cameraAssociationExclusion(source.sourcePageUrl)) return [];
  const name = ` ${normalizeCameraName(source.name)} `;
  return beaches.map((beach) => {
    const key = normalizeCameraName(beach.name);
    const named = Boolean(key) && name.includes(` ${key} `);
    const distance = distanceToCamera(source, beach);
    return { beach, named, distance };
  }).filter(({ beach, named, distance }) => distance !== null ? distance <= 2000 : named && compatibleCameraRegion(source, beach))
    .sort((a, b) => Number(b.named) - Number(a.named) || (a.distance ?? Infinity) - (b.distance ?? Infinity));
}

export function matchCameraBeach(source: DiscoveredCamera, beaches: DiscoveryBeach[]) {
  if (/\bfluvial\b/i.test(normalizeCameraName(source.name))) return null;
  if (cameraAssociationExclusion(source.sourcePageUrl)) return null;
  const reviewed = reviewedCameraAssociation(source);
  if (reviewed) {
    const matches = beaches.filter((beach) => normalizeCameraName(beach.name) === normalizeCameraName(reviewed.beachName) &&
      normalizeCameraName(beach.municipality ?? "") === normalizeCameraName(reviewed.municipality) &&
      distanceToCamera(source, beach) !== null && distanceToCamera(source, beach)! <= reviewed.maxDistanceMetres);
    return matches.length === 1 ? matches[0] : null;
  }
  const candidates = suggestCameraBeaches(source, beaches).filter(({ named, distance }) =>
    named && (distance === null || distance <= 2000));
  const safe = candidates.filter(({ beach }) => {
    const municipality = normalizeCameraName(beach.municipality ?? "");
    const parts = source.name.split("|").map(normalizeCameraName).filter(Boolean);
    // A location prefix may be dropped only when it names this municipality.
    if (parts.length > 1 && parts[0] === municipality) parts.shift();
    if (parts.join(" ") !== normalizeCameraName(beach.name)) return false;
    if (source.latitude !== null && source.longitude !== null) return true;
    return compatibleCameraRegion(source, beach);
  });
  return safe.length === 1 ? safe[0].beach : null;
}

export function reviewedCameraAssociation(source: DiscoveredCamera) {
  return associationRules.find((rule) => canonicalCameraUrl(rule.sourcePageUrl) === canonicalCameraUrl(source.sourcePageUrl));
}

export function cameraAssociationExclusion(sourcePageUrl: string | null) {
  if (!sourcePageUrl) return undefined;
  const key = (url: string) => canonicalCameraUrl(url).replace("https://www.netmadeira.com/webcams/show/netmadeira/", "https://www.netmadeira.com/webcams-madeira/");
  try { return associationExclusions.find((rule) => key(rule.sourcePageUrl) === key(sourcePageUrl)); }
  catch { return undefined; }
}

export function discoveryNotes(source: DiscoveredCamera, discoveredAt: string) {
  const reviewed = reviewedCameraAssociation(source);
  return `Fonte encontrada no catálogo público de ${source.provider} em ${discoveredAt}. ` +
    `Página de origem: ${source.sourcePageUrl}. Região indicada: ${source.region || "não indicada"}. ` +
    (source.latitude === null ? "" : `Coordenadas da fonte: ${source.latitude}, ${source.longitude}. `) +
    "Por verificar: emissão em direto, enquadramento da bandeira, ligação técnica e autorização para recolha/análise de imagens. A página responder não confirma que a emissão esteja disponível." +
    (reviewed ? ` Associação documental revista em ${reviewed.checkedOn}: ${reviewed.reason} Isto não confirma o enquadramento físico nem a visibilidade da bandeira.` : "");
}

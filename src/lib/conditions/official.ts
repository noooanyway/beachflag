import { parseApaInformation, parseWaterAnalysis, parseWarnings, nearestTideObservation, warningAreas } from "@/domain/conditions/official";
import { flagAiBaseUrl, parseFlagAiObservation, type FlagAiObservation } from "@/domain/conditions/flag-ai";
import type { Coordinates } from "@/lib/geo/distance";
import { fetchSource } from "./source-fetch";

export const APA_INFORMATION_LAYER = "https://sniambgeoogc.apambiente.pt/getogc/rest/services/SNIAmb/Praias/MapServer/0/query";
export const IPMA_WARNINGS_URL = "https://api.ipma.pt/open-data/forecast/warnings/warnings_www.json";
export const IH_STATIONS_URL = "https://ogcapi.hidrografico.pt/collections/tide_obs_nrt/instances/l1/locations?f=json&limit=100";

export async function getOfficialBeachInformation(beach: Coordinates & { officialCode: string | null; municipality: string | null }) {
  const areas = warningAreas(beach.municipality, beach);
  const apaUrl = new URL(APA_INFORMATION_LAYER);
  if (beach.officialCode && /^\d{1,15}$/.test(beach.officialCode)) apaUrl.search = new URLSearchParams({ f: "json", where: `codigo_praia=${beach.officialCode}`, outFields: "codigo_praia,codigo_agua_balnear,data_inicio_epoca_balnear,data_fim_epoca_balnear,classificacao_agua_balnear,vigilancia,posto_socorros,sanitarios,duche,estacionamento,apoio_balnear,acessivel,cadeira_anfibia,bandeira_azul,risco_derrocada,obras_em_curso,motivo_desacons_interdicao,motivo_desacons_interdicao_dsc", returnGeometry: "false" }).toString();
  const [apaRaw, warningRaw, tideRaw] = await Promise.all([
    apaUrl.search ? fetchSource(apaUrl, 300) : null,
    areas.length ? fetchSource(new URL(IPMA_WARNINGS_URL), 300) : null,
    fetchSource(new URL(IH_STATIONS_URL), 300)
  ]);
  const now = Date.now();
  const apa = apaRaw && beach.officialCode ? parseApaInformation(apaRaw, beach.officialCode) : null;
  const flagUrl = flagAiBaseUrl(process.env.FLAG_AI_URL);
  type BridgeResult = { observation: FlagAiObservation | null; state: "disabled" | "unavailable" | "no_recent_observation" | "available" };
  async function loadFlagAi(): Promise<BridgeResult> {
    if (!flagUrl || !apa?.waterCode) return { observation: null, state: process.env.FLAG_AI_URL ? "unavailable" : "disabled" };
    const url = new URL("/api/v1/ambiente", flagUrl);
    url.search = new URLSearchParams({ praias: `pt-${apa.waterCode.toLowerCase()}` }).toString();
    const raw = await fetchSource(url, 60);
    const observation = parseFlagAiObservation(raw, apa.waterCode, beach, Date.now());
    return { observation, state: observation ? "available" : raw ? "no_recent_observation" : "unavailable" };
  }
  const [analysisHtml, flagAi] = await Promise.all([apa ? fetchSource(new URL(apa.sourceUrl), 3600, "text") : null, loadFlagAi()]);
  return { fetchedAt: new Date().toISOString(), apa, warnings: parseWarnings(warningRaw, areas, now),
    waterAnalysis: typeof analysisHtml === "string" ? parseWaterAnalysis(analysisHtml, Date.now()) : null,
    tide: nearestTideObservation(tideRaw, beach, Date.now()), flagAiObservation: flagAi.observation, flagAiState: flagAi.state };
}
export type OfficialBeachInformation = Awaited<ReturnType<typeof getOfficialBeachInformation>>;

import "dotenv/config";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "../src/lib/db/prisma";
import { PUBLIC_BEACH_WHERE } from "../src/domain/beaches/visibility";
import { nearestTideObservation, parseApaInformation, parseWarnings, warningAreas } from "../src/domain/conditions/official";
import { fetchSource } from "../src/lib/conditions/source-fetch";
import { APA_INFORMATION_LAYER, IH_STATIONS_URL, IPMA_WARNINGS_URL } from "../src/lib/conditions/official";

try {
  const url = new URL(APA_INFORMATION_LAYER);
  url.search = new URLSearchParams({ f: "json", where: "categoria_agua_balnear IN (1,3)", outFields: "*", returnGeometry: "false", resultRecordCount: "1000" }).toString();
  const [raw, warnings, tides, beaches] = await Promise.all([
    fetchSource(url, 300), fetchSource(new URL(IPMA_WARNINGS_URL), 300), fetchSource(new URL(IH_STATIONS_URL), 300),
    prisma.beach.findMany({ where: PUBLIC_BEACH_WHERE, select: { name: true, officialCode: true, municipality: true, latitude: true, longitude: true } })
  ]);
  const data = raw as { features?: { attributes: { codigo_praia?: number } }[]; exceededTransferLimit?: boolean } | null;
  if (!data?.features?.length || data.exceededTransferLimit) throw new Error("Consulta APA indisponível ou incompleta; não é possível concluir a auditoria.");
  const index = new Map(data.features.map((feature) => [String(feature.attributes.codigo_praia), feature]));
  const now = Date.now();
  const rows = beaches.map((beach) => {
    const feature = beach.officialCode ? index.get(beach.officialCode) : null;
    const apa = feature && beach.officialCode ? parseApaInformation({ features: [feature] }, beach.officialCode) : null;
    const areas = warningAreas(beach.municipality, beach);
    return { name: beach.name, municipality: beach.municipality, officialCode: beach.officialCode,
      apaAvailable: Boolean(apa), classification: apa?.classification ?? null, seasonStart: apa?.seasonStart ?? null, seasonEnd: apa?.seasonEnd ?? null,
      warningAreas: areas, warningState: parseWarnings(warnings, areas, now).state,
      nearbyRecentGauge: nearestTideObservation(tides, beach, now)?.station ?? null };
  });
  const counts = { publicBeaches: rows.length, withApaInformation: rows.filter((row) => row.apaAvailable).length,
    withoutOfficialCode: rows.filter((row) => !row.officialCode).length, unmatchedOfficialCode: rows.filter((row) => row.officialCode && !row.apaAvailable).length,
    mappedWarningRegion: rows.filter((row) => row.warningAreas.length).length, availableWarningRegion: rows.filter((row) => row.warningState === "available").length,
    nearbyRecentGauge: rows.filter((row) => row.nearbyRecentGauge).length };
  const output = path.join(process.cwd(), ".local", "reports", "public-information-audit.json");
  await mkdir(path.dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify({ checkedAt: new Date(now).toISOString(), counts, limitations: "Não verifica HTML das análises em todas as praias, funcionamento dos equipamentos, vigilância atual, previsões astronómicas de maré nem permissões de câmaras.", rows }, null, 2));
  console.log(JSON.stringify(counts));
  console.log(`Relatório apenas de leitura: ${output}`);
} finally { await prisma.$disconnect(); }

import "dotenv/config";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import {
  APA_BEACH_LAYER,
  APA_CATALOGUE_SOURCE,
  parseApaBeaches
} from "../src/domain/beaches/catalogue";

const apply = process.argv.includes("--apply");
const prisma = new PrismaClient();

async function query(parameters: Record<string, string>) {
  const url = new URL(`${APA_BEACH_LAYER}/query`);
  url.search = new URLSearchParams({ f: "json", where: "1=1", ...parameters }).toString();
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`A APA respondeu com HTTP ${response.status}.`);
  const result = await response.json();
  if (result.error) throw new Error(`Erro APA: ${JSON.stringify(result.error)}`);
  return result;
}

async function main() {
  // Query IDs first, then fetch bounded batches to avoid ArcGIS transfer limits.
  const index = await query({ returnIdsOnly: "true" });
  if (!Array.isArray(index.objectIds) || !index.objectIds.length) {
    throw new Error("O serviço APA não devolveu identificadores de praias.");
  }
  const ids = index.objectIds as unknown[];
  if (!ids.every((id) => typeof id === "number" && Number.isSafeInteger(id))) {
    throw new Error("Identificadores inválidos recebidos da APA.");
  }
  const features: unknown[] = [];
  // Keep the query string below the service's URL length limit.
  const batchSize = 50;
  for (let offset = 0; offset < ids.length; offset += batchSize) {
    const batch = await query({
      objectIds: ids.slice(offset, offset + batchSize).join(","),
      outFields: "codigo_praia,nome_praia,concelho,categoria_agua_balnear",
      outSR: "4326",
      returnGeometry: "true"
    });
    if (batch.exceededTransferLimit || !Array.isArray(batch.features)) {
      throw new Error("A resposta APA está incompleta. A importação foi interrompida.");
    }
    features.push(...batch.features);
  }
  if (features.length !== ids.length) throw new Error("O total de praias recebido não corresponde ao índice APA.");
  const beaches = parseApaBeaches(features);
  const fetchedAt = new Date();
  const existing = await prisma.beach.findMany({
    select: { id: true, officialCode: true, slug: true }
  });
  const knownCodes = new Set(existing.map((beach) => beach.officialCode));
  const created = beaches.filter((beach) => !knownCodes.has(beach.officialCode)).length;
  const snapshot = {
    source: APA_BEACH_LAYER,
    fetchedAt: fetchedAt.toISOString(),
    count: beaches.length,
    creates: created,
    updates: beaches.length - created,
    beaches
  };
  const output = path.join(process.cwd(), ".local", "catalogue", "apa-beaches.json");
  await mkdir(path.dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify(snapshot, null, 2), "utf8");
  console.log(`APA: ${beaches.length} praias válidas. A criar: ${created}. A atualizar: ${beaches.length - created}.`);
  console.log(`Cópia da consulta: ${output}`);
  if (!apply) {
    console.log("Simulação concluída. Usa pnpm beaches:import --apply para guardar na base de dados.");
    return;
  }

  // All writes commit together. Existing identifiers, slugs, reports, cameras and
  // manually managed flags (active/lifeguard) are preserved on repeated imports.
  await prisma.$transaction(async (tx) => {
    for (const beach of beaches) {
      const { slug, ...data } = beach;
      const stored = await tx.beach.upsert({
        where: { officialCode: beach.officialCode },
        create: {
          ...data, slug, catalogueSource: APA_CATALOGUE_SOURCE, catalogueUpdatedAt: fetchedAt
        },
        update: {
          ...data, catalogueSource: APA_CATALOGUE_SOURCE, catalogueUpdatedAt: fetchedAt
        },
        select: { id: true }
      });
      await tx.flagState.upsert({
        where: { beachId: stored.id },
        update: {},
        create: { beachId: stored.id, confidenceScore: 0 }
      });
    }
  }, { timeout: 120_000 });
  console.log("Importação concluída. Os estados novos começam sem observações.");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());

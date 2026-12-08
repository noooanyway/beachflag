import "dotenv/config";
import { mkdir, writeFile } from "node:fs/promises";
import { PrismaClient } from "@prisma/client";
import manifest from "../src/data/camera-sources.json";
import { importDiscoveredCameras } from "../src/lib/db/camera-import";

const prisma = new PrismaClient();
const apply = process.argv.includes("--apply");
async function main() {
  const report = await importDiscoveredCameras(prisma, manifest, apply);
  await mkdir(".local/cameras", { recursive: true });
  await writeFile(".local/cameras/import-report.json", JSON.stringify(report, null, 2), "utf8");
  console.log(JSON.stringify({ apply, sources: report.rows.length, existing: report.rows.filter((r) => r.result === "existing").length,
    candidates: report.rows.filter((r) => r.result === "matched").length,
    needsReview: report.rows.filter((r) => r.result === "review_required").length,
    coveredBeaches: report.coveredBeaches, totalBeaches: report.totalBeaches }, null, 2));
  if (!apply) console.log("Simulação. Usa pnpm cameras:import --apply para guardar as correspondências claras.");
}
main().catch((error: unknown) => { console.error(error instanceof Error ? error.message : "Erro de importação."); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());

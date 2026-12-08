import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { cameraDiscoverySchema, cameraSourceSchema, type DiscoveredCamera } from "../src/domain/cameras/discovery";

// Parse HTML without running scripts or loading images, players or other resources.
const { JSDOM } = createRequire(import.meta.url)("jsdom") as {
  JSDOM: new (html: string, options: { url: string }) => { window: { document: Document; close(): void } };
};
const indexes = [
  { provider: "MEO Beachcam" as const, url: "https://beachcam.meo.pt/livecams/" },
  { provider: "Surftotal" as const, url: "https://www.surftotal.com/" },
  { provider: "NetMadeira" as const, url: "https://www.netmadeira.com/webcams-madeira-for-webmasters" },
];

async function main() {
  const sources: DiscoveredCamera[] = [];
  const counts: { url: string; count: number }[] = [];
  for (const index of indexes) {
    const response = await fetch(index.url, { signal: AbortSignal.timeout(30_000) });
    if (!response.ok) throw new Error(`${index.provider}: HTTP ${response.status}`);
    const html = await response.text();
    if (html.length > 3_000_000) throw new Error("Índice demasiado grande.");
    const dom = new JSDOM(html, { url: index.url });
    const document = dom.window.document;
    const found: DiscoveredCamera[] = [];
    if (index.provider === "MEO Beachcam") {
      for (const row of document.querySelectorAll("li.liveCamsGrid__list-item")) {
        const href = row.querySelector("a")?.getAttribute("href");
        const name = row.getAttribute("data-name");
        if (!href || !name) continue;
        const url = new URL(href, index.url); url.protocol = "https:";
        const lat = row.getAttribute("data-lat"); const lon = row.getAttribute("data-lon");
        found.push(cameraSourceSchema.parse({ name, provider: index.provider, sourcePageUrl: url.toString(),
          latitude: lat?.trim() ? Number(lat) : null, longitude: lon?.trim() ? Number(lon) : null,
          region: row.getAttribute("data-region") ?? "" }));
      }
    } else if (index.provider === "Surftotal") {
      for (const link of document.querySelectorAll("a[href]")) {
        const url = new URL(link.getAttribute("href")!, index.url);
        if (!/^\/camaras-report\/[^/]+\/[^/]+\/?$/.test(url.pathname) || url.pathname.includes("bali-indonesia")) continue;
        const name = link.textContent?.trim();
        if (!name || name.length < 2) continue;
        found.push(cameraSourceSchema.parse({ name, provider: index.provider, sourcePageUrl: url.toString(),
          latitude: null, longitude: null, region: url.pathname.split("/")[2] }));
      }
    } else {
      for (const text of document.querySelectorAll("textarea.webcam-share")) {
        const frame = /src="([^"]+)"/.exec(text.textContent ?? "")?.[1];
        const name = text.previousElementSibling?.textContent?.trim();
        if (!frame || !name) continue;
        found.push(cameraSourceSchema.parse({ name, provider: index.provider, sourcePageUrl: frame,
          latitude: null, longitude: null, region: "Madeira" }));
      }
    }
    dom.window.close();
    const unique = [...new Map(found.map((source) => [source.sourcePageUrl, source])).values()];
    if (!unique.length) throw new Error(`${index.provider}: não foram encontradas câmaras; rever o formato do índice.`);
    counts.push({ url: index.url, count: unique.length }); sources.push(...unique);
    console.log(`${index.provider}: ${unique.length} páginas de câmaras encontradas.`);
  }
  const manifest = cameraDiscoverySchema.parse({ discoveredAt: new Date().toISOString(), indexes: counts, sources });
  await mkdir("src/data", { recursive: true });
  await writeFile("src/data/camera-sources.json", JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log("Catálogo de fontes atualizado. Não foram descarregadas imagens nem iniciada captura/ML.");
}
main().catch((error: unknown) => { console.error(error instanceof Error ? error.message : "Erro de pesquisa."); process.exitCode = 1; });

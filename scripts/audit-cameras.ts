import "dotenv/config";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { PrismaClient } from "@prisma/client";
import { chromium, type Page } from "@playwright/test";
import manifest from "../src/data/camera-sources.json";
import { cameraAssociationExclusion, cameraDiscoverySchema, canonicalCameraUrl, distanceToCamera, matchCameraBeach, suggestCameraBeaches, type DiscoveredCamera } from "../src/domain/cameras/discovery";
import { cameraProviderLink, providerPage } from "../src/domain/cameras/feed";
import { resolveCameraFeed } from "../src/lib/cameras/feed-resolver";
import { ApiError } from "../src/lib/api/errors";

// Read-only audit. No registration, permission/status changes, captures or ML.
// Signed URLs stay in memory; the report contains only public source pages.
const playback = process.argv.includes("--playback");
const resume = process.argv.includes("--resume");
const retryFailed = process.argv.includes("--retry-failed");
const retryPlayback = process.argv.includes("--retry-playback");
if ((retryFailed || retryPlayback) && !resume) throw new Error("Usar --resume antes de repetir resultados.");
const output = ".local/cameras/catalogue-audit.json";
const db = new PrismaClient();
type Probe = { result: string; width?: number; height?: number; live?: boolean | null; error?: string; pageHttpStatus?: number | null };
type Row = {
  name: string; provider: string; sourcePageUrl: string | null; checkedAt: string;
  beach: string | null; municipality: string | null; association: string; associationNote?: string; distanceMetres: number | null;
  suggestions: string[]; cameraIds: string[]; feed: Probe; nextAction: string;
  previousFeed?: Probe;
};

async function probe(page: Page, url: string): Promise<Probe> {
  return page.evaluate(async (url): Promise<Probe> => {
    const Hls = (window as unknown as { Hls: typeof import("hls.js").default }).Hls;
    const video = document.createElement("video"); video.muted = true; video.playsInline = true; document.body.append(video);
    let hls: import("hls.js").default | undefined;
    let live: boolean | null = null;
    return new Promise((resolve) => {
      let lastTime: number | null = null;
      let finished = false;
      const finish = (result: Probe) => {
        if (finished) return; finished = true;
        clearTimeout(deadline); clearInterval(timer); hls?.destroy(); video.pause(); video.removeAttribute("src"); video.load(); video.remove(); resolve(result);
      };
      const deadline = setTimeout(() => finish({ result: "playback_failed", error: "Sem avanço em 20 segundos" }), 20_000);
      const timer = setInterval(() => {
        if (video.readyState >= 2 && video.videoWidth > 0 && !video.paused) {
          if (lastTime !== null && video.currentTime > lastTime + 0.3) finish({ result: "playing", width: video.videoWidth, height: video.videoHeight, live });
          else if (lastTime === null) lastTime = video.currentTime;
        }
      }, 250);
      video.addEventListener("error", () => finish({ result: "playback_failed", error: `MediaError ${video.error?.code ?? 0}` }), { once: true });
      if (new URL(url).pathname.endsWith(".m3u8") && Hls.isSupported()) {
        hls = new Hls({ maxBufferLength: 4, backBufferLength: 0, capLevelToPlayerSize: true, startLevel: 0 });
        hls.on(Hls.Events.LEVEL_LOADED, (_, data) => { live = data.details.live; });
        hls.on(Hls.Events.ERROR, (_, data) => { if (data.fatal) finish({ result: "playback_failed", error: `${data.type}/${data.details}` }); });
        hls.on(Hls.Events.MANIFEST_PARSED, () => { void video.play().catch(() => finish({ result: "playback_failed", error: "Reprodução recusada pelo navegador" })); });
        hls.loadSource(url); hls.attachMedia(video);
      } else { video.src = url; void video.play().catch(() => finish({ result: "playback_failed", error: "Reprodução recusada pelo navegador" })); }
    });
  }, url);
}

async function probeImage(page: Page, url: string): Promise<Probe> {
  return page.evaluate((url): Promise<Probe> => new Promise((resolve) => {
    const img = document.createElement("img");
    const finish = (result: Probe) => { clearTimeout(timer); img.onload = null; img.onerror = null; img.removeAttribute("src"); img.remove(); resolve(result); };
    const timer = setTimeout(() => finish({ result: "image_failed", error: "Sem imagem em 15 segundos" }), 15_000);
    img.onload = () => finish({ result: "image_loaded", width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => finish({ result: "image_failed", error: "Imagem recusada ou indisponível" });
    document.body.append(img); img.src = url;
  }), url);
}

const labels: Record<string, string> = {
  embed_available: "Leitor oficial disponível; reprodução por confirmar", image_loaded: "Imagem carregada; atualidade por confirmar", image_failed: "Falhou ao carregar imagem",
  playing: "Vídeo reproduzido", resolved: "Ligação resolvida; reprodução não testada", playback_failed: "Falhou no leitor",
  resolution_failed: "Ligação não resolvida", integration_missing: "Integração em falta", denied: "Utilização recusada",
  image_only: "Só imagem configurada", manual: "Revisão técnica manual necessária",
  excluded: "Associação inadequada — fonte descartada", missing: "Sem associação", consistent: "Coerente por nome e geografia", review: "Associação por confirmar",
  mismatch: "Distância incompatível (>2 km)", duplicate: "Associações múltiplas à mesma fonte",
};
function action(feed: Probe) {
  switch (feed.result) {
    case "embed_available": return "Confirmar a reprodução no iframe oficial; não fornece imagens diretas para ML.";
    case "image_loaded": return "Imagem pontual, sem atualização automática; confirmar conteúdo/data e renovar no painel.";
    case "image_failed": return "Renovar a ligação da imagem e verificar no fornecedor.";
    case "playing": return "Rever enquadramento na época balnear; não comprova bandeira ou captação recente.";
    case "integration_missing": return "Implementar adaptador do fornecedor ou configurar ligação direta autorizada.";
    case "playback_failed": return "Comparar com o leitor do fornecedor; rever manifesto, segmentos, CORS e eventual indisponibilidade.";
    case "resolution_failed": return "Rever página, formato do leitor e autorização temporária no fornecedor.";
    case "denied": return "Manter bloqueada; não testar sem revisão da autorização.";
    default: return "Rever configuração técnica no painel.";
  }
}
function markdown(rows: Row[]) {
  const count = (key: "feed" | "association") => {
    const counts: Record<string, number> = {};
    for (const row of rows) { const status = key === "feed" ? row.feed.result : row.association; counts[status] = (counts[status] ?? 0) + 1; }
    return Object.entries(counts).map(([name, count]) => `| ${labels[name] ?? name} | ${count} |`).join("\n");
  };
  const providerCounts = [...new Set(rows.map((row) => row.provider))].map((provider) => {
    const sources = rows.filter((row) => row.provider === provider);
    return `| ${provider} | ${sources.length} | ${sources.filter((row) => row.feed.result === "playing").length} | ${sources.filter((row) => row.feed.result === "resolution_failed").length} | ${sources.filter((row) => row.feed.result === "playback_failed").length} | ${sources.filter((row) => row.feed.result === "integration_missing").length} | ${sources.filter((row) => row.feed.result === "image_loaded").length} | ${sources.filter((row) => row.feed.result === "embed_available").length} |`;
  }).join("\n");
  const reasons = new Map<string, number>();
  for (const row of rows.filter((row) => row.feed.result !== "playing")) {
    const reason = row.feed.error ?? labels[row.feed.result]; reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
  }
  const cell = (value: string | null) => (value ?? "—").replace(/\|/g, "/").replace(/[\r\n]/g, " ");
  const table = (list: Row[]) => !list.length ? "Nenhuma fonte nesta categoria." : "| Fonte | Fornecedor | Praia atual | Associação | Vídeo | Ação / sugestões |\n| --- | --- | --- | --- | --- | --- |\n" + list.map((row) =>
    `| ${row.sourcePageUrl ? `[${cell(row.name)}](${cameraProviderLink(row.sourcePageUrl)})` : cell(row.name)} | ${cell(row.provider)} | ${cell(row.beach)}${row.municipality ? ` (${cell(row.municipality)})` : ""} | ${labels[row.association]}${row.associationNote ? `: ${cell(row.associationNote)}` : ""}${row.distanceMetres !== null ? `; ${Math.round(row.distanceMetres)} m` : ""} | ${labels[row.feed.result]}${row.feed.width ? ` ${row.feed.width}×${row.feed.height}` : ""}${row.feed.error ? `: ${cell(row.feed.error)}` : ""}${row.feed.pageHttpStatus ? `; página HTTP ${row.feed.pageHttpStatus}` : ""}${row.previousFeed ? ` (repetido; antes: ${labels[row.previousFeed.result]})` : ""} | ${cell(row.nextAction)}${row.suggestions.length && row.association !== "consistent" ? ` Sugestões, sem atribuição automática: ${row.suggestions.map(cell).join("; ")}.` : ""} |`).join("\n");
  return `# Auditoria de câmaras — ${new Date().toLocaleDateString("pt-PT")}\n\n` +
    `Relatório de ${rows.length} fontes atualizado em ${new Date().toISOString()}. Testes de reprodução entre ${rows.map((row) => row.checkedAt).sort()[0]} e ${rows.map((row) => row.checkedAt).sort().at(-1)}; retomas reutilizam resultados anteriores. Base local do proprietário; um clone novo pode ter outras associações. Comando: \`pnpm cameras:audit --playback\`. Não altera a base. Leitores incorporados e imagens são apresentados separadamente de vídeo reproduzido.\n\n` +
    "## Método e limites\n\nConsulta o mesmo resolvedor do painel e testa descodificação/avanço num Chromium, com som desligado e prazo de 20 segundos. Até três testes simultâneos, sem guardar vídeos, frames ou URLs assinadas. Vídeo reproduzido não comprova captação recente, imagem útil ou bandeira visível. Fora da época balnear, a ausência de bandeira não conta como avaria. Falha de reprodução é um resultado deste teste, não uma declaração de câmara offline. Fontes sem adaptador ficam explicitamente como integração em falta.\n\n" +
    "Associações são comparadas com nome e coordenadas do catálogo; estas coordenadas podem ser aproximadas. «Coerente» é verificação automática, não confirmação no terreno. Distância >2 km ou associação diferente da correspondência única exige revisão humana. Sugestões não foram aplicadas.\n\n" +
    `## Reprodução\n\n| Resultado | Fontes |\n| --- | --- |\n${count("feed")}\n\n## Associações\n\n| Resultado | Fontes |\n| --- | --- |\n${count("association")}\n\n` +
    `## Resultado por fornecedor\n\n| Fornecedor | Total | Vídeo reproduzido | Ligação não resolvida | Falha no leitor | Sem adaptador | Imagem carregada | Leitor incorporado |\n| --- | --- | --- | --- | --- | --- | --- | --- |\n${providerCounts}\n\n` +
    `## Pendências técnicas\n\n| Diagnóstico | Fontes |\n| --- | --- |\n${[...reasons].map(([reason, count]) => `| ${cell(reason)} | ${count} |`).join("\n")}\n\n` +
    `## Associações existentes a rever\n\n${table(rows.filter((r) => !["missing", "consistent"].includes(r.association)))}\n\n` +
    `## Fontes sem associação\n\n${table(rows.filter((r) => r.association === "missing"))}\n\n` +
    `## Fontes associadas coerentes\n\n${table(rows.filter((r) => r.association === "consistent"))}\n`;
}

try {
  const [cameras, beaches] = await Promise.all([
    db.camera.findMany({ include: { beach: true } }),
    db.beach.findMany({ where: { isActive: true }, select: { id: true, name: true, municipality: true, latitude: true, longitude: true } }),
  ]);
  const sources: Array<DiscoveredCamera> = cameraDiscoverySchema.parse(manifest).sources;
  const urls = new Set(sources.map((source) => canonicalCameraUrl(source.sourcePageUrl)));
  for (const camera of cameras) if (camera.sourcePageUrl && !urls.has(canonicalCameraUrl(camera.sourcePageUrl))) {
    urls.add(canonicalCameraUrl(camera.sourcePageUrl));
    sources.push({ name: camera.name, sourcePageUrl: camera.sourcePageUrl, provider: camera.provider as DiscoveredCamera["provider"], region: "", latitude: camera.latitude, longitude: camera.longitude });
  }
  const linksFor = (source: DiscoveredCamera) => cameras.filter((camera) => camera.sourcePageUrl && canonicalCameraUrl(camera.sourcePageUrl) === canonicalCameraUrl(source.sourcePageUrl));
  function associationFor(source: DiscoveredCamera, linked: typeof cameras) {
    const camera = linked[0];
    const distance = camera ? distanceToCamera(source, camera.beach) : null;
    const match = matchCameraBeach(source, beaches);
    const exclusion = cameraAssociationExclusion(source.sourcePageUrl);
    const association = !camera ? "missing" : exclusion ? "excluded" : new Set(linked.map((c) => c.beachId)).size > 1 ? "duplicate" : distance !== null && distance > 2000 ? "mismatch" : match?.id === camera.beachId ? "consistent" : "review";
    return { beach: camera?.beach.name ?? null, municipality: camera?.beach.municipality ?? null,
      association, associationNote: exclusion?.reason, distanceMetres: distance === null ? null : Math.round(distance), cameraIds: linked.map((c) => c.id),
      suggestions: suggestCameraBeaches(source, beaches).slice(0, 3).map((s) => `${s.beach.name} (${s.beach.municipality ?? "concelho desconhecido"})`) };
  }
  const savedRows: Row[] = resume ? JSON.parse(await readFile(output, "utf8")).rows : [];
  // Association evidence is always refreshed from the local database, even when
  // playback results are resumed; never preserve obsolete suggestions.
  for (const row of savedRows) {
    const source = sources.find((source) => source.sourcePageUrl === row.sourcePageUrl);
    if (source) Object.assign(row, associationFor(source, linksFor(source)));
  }
  const retryResults = new Set(retryPlayback ? ["playback_failed"] : ["resolution_failed", "playback_failed", "integration_missing", "image_failed"]);
  const previous = new Map(savedRows.map((row) => [row.sourcePageUrl, row.feed]));
  const rows = retryFailed || retryPlayback ? savedRows.filter((row) => !retryResults.has(row.feed.result)) : savedRows;
  const done = new Set(rows.map((row) => row.sourcePageUrl));
  const pending = sources.filter((source) => !done.has(source.sourcePageUrl));
  const browser = playback && pending.length ? await chromium.launch({ headless: true }) : null;
  await mkdir(".local/cameras", { recursive: true });
  let write = Promise.resolve();
  const save = () => { const data = JSON.stringify({ playback, rows }, null, 2); write = write.then(() => writeFile(output, data)); return write; };
  try {
    await Promise.all(Array.from({ length: 3 }, async () => {
      const page = browser ? await browser.newPage() : null;
      if (page) {
        await page.route("http://localhost:3000/__camera_audit", (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Diagnóstico local</title>" }));
        await page.goto("http://localhost:3000/__camera_audit");
        // tsx/esbuild preserves function names through this helper. Functions
        // serialized into the browser need the same harmless naming helper.
        await page.addScriptTag({ content: "window.__name = (fn) => fn;" });
        await page.addScriptTag({ path: createRequire(import.meta.url).resolve("hls.js/dist/hls.min.js") });
      }
      let httpFailures: string[] = [];
      page?.on("response", (response) => {
        const url = new URL(response.url());
        if (response.status() >= 400 && ["video-auth1.iol.pt", "video-auth2.iol.pt", "stream.surftotal.com"].includes(url.hostname)) {
          httpFailures.push(`${url.pathname.endsWith(".m3u8") ? "Manifesto" : "Recurso de vídeo"} HTTP ${response.status()}`);
        }
      });
      while (pending.length) {
        httpFailures = [];
        const source = pending.shift()!;
        const linked = linksFor(source);
        const camera = linked[0];
        const association = associationFor(source, linked);
        let feed: Probe;
        try {
          if (linked.some((c) => c.usagePermission === "denied")) feed = { result: "denied" };
          else if (!camera?.streamUrl && !camera?.snapshotUrl && !providerPage(source.sourcePageUrl)) {
            let pageHttpStatus: number | null = null;
            // Only exact, versioned discovery pages can be checked server-side.
            if (manifest.sources.some((entry) => entry.sourcePageUrl === source.sourcePageUrl)) {
              const response = await fetch(source.sourcePageUrl, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(10_000) }).catch(() => null);
              pageHttpStatus = response?.status ?? null; await response?.body?.cancel().catch(() => undefined);
            }
            feed = { result: "integration_missing", pageHttpStatus };
          }
          else {
            const resolved = await resolveCameraFeed({ streamUrl: camera?.streamUrl ?? null, snapshotUrl: camera?.snapshotUrl ?? null, sourcePageUrl: source.sourcePageUrl, usagePermission: camera?.usagePermission ?? "unknown" });
            const target = new URL(resolved.url);
            if (resolved.kind === "embed") feed = { result: "embed_available" };
            else if (resolved.kind === "image") feed = page ? await probeImage(page, resolved.url) : { result: "image_only" };
            else if (target.protocol !== "https:" || !["video-auth1.iol.pt", "video-auth2.iol.pt", "stream.surftotal.com"].includes(target.hostname)) feed = { result: "manual" };
            else feed = page ? await probe(page, resolved.url) : { result: "resolved" };
          }
        } catch (error) {
          // A harness failure must stop the run, rather than mislabel cameras.
          if (error instanceof Error && /page\.evaluate|browser|__name/.test(error.message)) throw new Error("Falha no navegador de diagnóstico; repetir a auditoria.");
          feed = { result: "resolution_failed", error: error instanceof ApiError ? error.message : "Erro de rede ou resposta incompatível" };
        }
        if (feed.result === "playback_failed" && httpFailures.length) feed.error = [...new Set([feed.error, ...httpFailures])].filter(Boolean).join("; ");
        rows.push({ name: source.name, provider: source.provider ?? "Sem fornecedor", sourcePageUrl: source.sourcePageUrl,
          checkedAt: new Date().toISOString(), ...association, feed,
          nextAction: feed.error?.startsWith("O fornecedor indica") ? "Aguardar reposição pelo fornecedor; confirmar na página de origem." : action(feed),
          ...(previous.has(source.sourcePageUrl) ? { previousFeed: previous.get(source.sourcePageUrl) } : {}) });
        await save();
        console.log(`${rows.length}/${sources.length} ${source.name}: ${feed.result}; ${association.association}`);
      }
      await page?.close();
    }));
  } finally { await browser?.close(); await write; }
  rows.sort((a, b) => a.name.localeCompare(b.name, "pt")); await save();
  await writeFile("docs/CAMERA_AUDIT.md", markdown(rows));
  console.log("Relatório: docs/CAMERA_AUDIT.md. Diagnóstico privado: .local/cameras/catalogue-audit.json. Base sem alterações.");
} finally { await db.$disconnect(); }

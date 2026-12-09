import "dotenv/config";
import { mkdir, writeFile } from "node:fs/promises";
import shortlist from "../src/data/ml-camera-shortlist.json";
import { resolveCameraFeed } from "../src/lib/cameras/feed-resolver";

const results = [];
for (const source of shortlist) {
  const checkedAt = new Date().toISOString();
  try {
    const feed = await resolveCameraFeed({ streamUrl: null, snapshotUrl: null, usagePermission: "unknown", sourcePageUrl: source.sourcePageUrl });
    const response = await fetch(feed.url, { redirect: "error", signal: AbortSignal.timeout(10_000), cache: "no-store" });
    let playlist = "";
    if (response.ok && response.body) {
      const reader = response.body.getReader();
      const chunks: Uint8Array[] = []; let size = 0;
      try {
        while (true) {
          const { value, done } = await reader.read(); if (done) break;
          size += value.byteLength; if (size > 128 * 1024) throw new Error("playlist too large");
          chunks.push(value);
        }
        playlist = Buffer.concat(chunks).toString("utf8");
      } finally { await reader.cancel().catch(() => undefined); }
    } else await response.body?.cancel().catch(() => undefined);
    results.push({ name: source.name, sourcePageUrl: source.sourcePageUrl, checkedAt,
      feedResolved: true, playlistHttpStatus: response.status, playlistRecognized: playlist.startsWith("#EXTM3U"),
      endList: playlist.startsWith("#EXTM3U") ? playlist.includes("#EXT-X-ENDLIST") : null,
      captureTimeVerified: false, flagVisibility: "unknown", usagePermission: "unknown" });
  } catch {
    results.push({ name: source.name, sourcePageUrl: source.sourcePageUrl, checkedAt, feedResolved: false,
      note: "Diagnóstico inconclusivo. Rever no painel/fornecedor; não significa câmara offline.",
      captureTimeVerified: false, flagVisibility: "unknown", usagePermission: "unknown" });
  }
}
await mkdir(".local/cameras", { recursive: true });
await writeFile(".local/cameras/ml-shortlist-check.json", JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
console.log("Só foram consultadas páginas e playlists. Sem frames, tokens persistidos, alterações na base ou reports.");

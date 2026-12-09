export interface FeedSignals {
  error?: boolean;
  paused: boolean;
  hasFrame: boolean;
  lastProgressAt: number | null;
  now: number;
  programDateTime: number | null;
  isLive: boolean | null;
}

export function classifyFeed(signals: FeedSignals) {
  if (signals.error) return { status: "error", label: "Não foi possível reproduzir" } as const;
  if (!signals.hasFrame) return { status: "loading", label: "A aguardar imagem" } as const;
  if (signals.paused) return { status: "paused", label: "Reprodução em pausa" } as const;
  if (signals.lastProgressAt === null || signals.now - signals.lastProgressAt > 15_000) {
    return { status: "stalled", label: "Sem avanço do vídeo" } as const;
  }
  if (signals.programDateTime !== null && signals.now - signals.programDateTime > 120_000) {
    return { status: "delayed", label: "Transmissão com atraso" } as const;
  }
  return { status: "playing", label: signals.isLive === true ? "Transmissão em reprodução" : "Vídeo em reprodução" } as const;
}

export function safePreviewUrl(value: string) {
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return null;
    return url.toString();
  } catch { return null; }
}

export function providerPage(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) return null;
    if (url.hostname === "beachcam.meo.pt" && /^\/livecams\/[a-z0-9-]+\/$/.test(url.pathname)) return url;
    if (["www.surftotal.com", "surftotal.com"].includes(url.hostname) && /^\/camaras-report\/[a-z0-9-]+\/[a-z0-9-]+\/?$/.test(url.pathname)) return url;
  } catch { /* Unsupported source. */ }
  return null;
}

// Only known public player hosts are accepted from third-party HTML. Never
// evaluate provider JavaScript, follow arbitrary redirects or fetch media here.
export function extractProviderFeed(pageUrl: string, html: string) {
  const page = providerPage(pageUrl);
  if (!page) return null;
  const candidate = page.hostname === "beachcam.meo.pt"
    ? /data-video-url=["']([^"']+)["']/i.exec(html)?.[1]
    : /<source\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/i.exec(html)?.[1];
  if (!candidate) return null;
  const decoded = candidate.replace(/&amp;/g, "&").replace(/&#(?:0*38|x0*26);/gi, "&");
  const safe = safePreviewUrl(decoded);
  if (!safe) return null;
  const url = new URL(safe);
  if (url.protocol !== "https:" || !url.pathname.endsWith(".m3u8")) return null;
  if (page.hostname === "beachcam.meo.pt" && !["video-auth1.iol.pt", "video-auth2.iol.pt"].includes(url.hostname)) return null;
  if (page.hostname.includes("surftotal.com") && url.hostname !== "stream.surftotal.com") return null;
  return url.toString();
}

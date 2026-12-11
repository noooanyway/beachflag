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
    if (url.hostname === "www.netmadeira.com" && !url.port) {
      const legacy = /^\/webcams\/show\/netmadeira\/([a-z0-9-]+)\/?$/.exec(url.pathname);
      if (legacy) return new URL(`https://www.netmadeira.com/webcams-madeira/${legacy[1]}`);
      if (/^\/webcams-madeira\/[a-z0-9-]+\/?$/.test(url.pathname)) return url;
    }
  } catch { /* Unsupported source. */ }
  return null;
}

export function cameraProviderLink(value: string | null) {
  return providerPage(value)?.toString() ?? value;
}

// NetMadeira's old share URLs can show a disabled placeholder while the public
// detail page provides YouTube or a signed image. Use only its main player/image.
export function extractNetMadeiraPreview(pageUrl: string, html: string) {
  const page = providerPage(pageUrl);
  if (page?.hostname !== "www.netmadeira.com") return null;
  const id = /<div\b[^>]*\bclass=["'][^"']*\biframe-wrapper\b[^"']*["'][^>]*>\s*<iframe\b[^>]*\bsrc=["']https:\/\/(?:www\.)?youtube\.com\/embed\/([a-zA-Z0-9_-]{11})(?:\?[^"']*)?["']/i.exec(html)?.[1];
  if (id) return { kind: "embed" as const, url: `https://www.youtube.com/embed/${id}?autoplay=1&mute=1&rel=0` };
  const image = /<img\b(?=[^>]*\bid=["']webcam_image["'])[^>]*\bsrc=["']([^"']+)["']/i.exec(html)?.[1];
  if (!image) return null;
  try {
    const url = new URL(image, page);
    const slug = page.pathname.replace(/\/$/, "").split("/").pop();
    if (url.protocol === "https:" && url.hostname === page.hostname && !url.port && !url.username && !url.password && !url.search && !url.hash &&
      new RegExp(`^/webcams-madeira/load/netmadeira/${slug}/[0-9]+/[a-f0-9]+$`).test(url.pathname)) return { kind: "image" as const, url: url.toString() };
  } catch { /* Invalid provider image. */ }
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

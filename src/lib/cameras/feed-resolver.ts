import { extractNetMadeiraPreview, extractProviderFeed, providerPage, safePreviewUrl } from "@/domain/cameras/feed";
import { badRequest } from "@/lib/api/errors";

interface PreviewCamera {
  streamUrl: string | null;
  snapshotUrl: string | null;
  sourcePageUrl: string | null;
  usagePermission: string;
}

// The public Beachcam player obtains this short-lived signature before opening
// its HLS URL. Use that same access flow; never invent signatures or relay media.
async function authorizeBeachcamFeed(value: string) {
  const url = new URL(value);
  if (!["video-auth1.iol.pt", "video-auth2.iol.pt"].includes(url.hostname) ||
      !/^\/auth-beachcam\/[a-zA-Z0-9_-]+\/(?:playlist|chunklist|clip)\.m3u8$/.test(url.pathname)) return value;
  for (const endpoint of ["/api/video-token", "/api/livecam/access"]) {
    const response = await fetch(`https://beachcam.meo.pt${endpoint}`, {
      redirect: "error", cache: "no-store", signal: AbortSignal.timeout(10_000), headers: { Accept: "text/plain" },
    }).catch(() => null);
    if (!response?.ok || !response.body) { await response?.body?.cancel().catch(() => undefined); continue; }
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = []; let size = 0;
    try {
      while (true) {
        const { done, value: chunk } = await reader.read();
        if (done) break;
        size += chunk.byteLength;
        if (size > 8192) badRequest("A resposta de acesso do Beachcam excede o tamanho permitido.");
        chunks.push(chunk);
      }
    } finally { await reader.cancel().catch(() => undefined); }
    const token = Buffer.concat(chunks).toString("utf8").trim();
    if (!/^[a-zA-Z0-9+/_=%-]{16,8192}$/.test(token)) continue;
    url.searchParams.set("wmsAuthSign", token);
    return url.toString();
  }
  badRequest("Não foi possível obter a autorização temporária do leitor Beachcam. A câmara pode continuar disponível na página do fornecedor.");
}

export async function resolveCameraFeed(camera: PreviewCamera) {
  if (camera.usagePermission === "denied") badRequest("Esta fonte está marcada como utilização não autorizada.");
  if (camera.streamUrl) {
    const url = safePreviewUrl(camera.streamUrl);
    if (!url) badRequest("Ligação de vídeo inválida.");
    return { kind: "video" as const, url: await authorizeBeachcamFeed(url), origin: "configured" as const, resolvedAt: new Date().toISOString() };
  }
  if (camera.snapshotUrl) {
    const url = safePreviewUrl(camera.snapshotUrl);
    if (!url) badRequest("Ligação de imagem inválida.");
    return { kind: "image" as const, url, origin: "configured" as const, resolvedAt: new Date().toISOString() };
  }
  const page = providerPage(camera.sourcePageUrl);
  if (!page) badRequest("Ainda não existe uma ligação direta compatível. Configura o vídeo ou imagem, ou abre a página do fornecedor.");
  const response = await fetch(page, {
    redirect: "error", cache: "no-store", signal: AbortSignal.timeout(15_000),
    headers: { Accept: "text/html" },
  }).catch(() => null);
  if (!response?.ok || !response.body) badRequest("Não foi possível consultar a página do fornecedor. Tenta novamente mais tarde.");
  const reader = response.body.getReader();
  let html = ""; let size = 0;
  const decoder = new TextDecoder();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 2_000_000) badRequest("A página excede o tamanho permitido para consulta.");
      html += decoder.decode(value, { stream: true });
    }
    html += decoder.decode();
  } finally { await reader.cancel().catch(() => undefined); }
  if (page.hostname === "www.netmadeira.com") {
    const preview = extractNetMadeiraPreview(page.toString(), html);
    if (!preview) badRequest("A página atual da NetMadeira não apresentou um leitor ou imagem compatível. Consulta o fornecedor; isto não confirma que a câmara esteja offline.");
    return { ...preview, origin: "provider_page" as const, resolvedAt: new Date().toISOString() };
  }
  const url = extractProviderFeed(page.toString(), html);
  if (!url && page.hostname.includes("surftotal.com") && /<h4[^>]*>\s*Pedimos desculpa c[aâ]mara temporariamente indispon[ií]vel\s*<\/h4>/i.test(html)) {
    badRequest("O fornecedor indica que esta câmara está temporariamente indisponível. Tenta novamente mais tarde ou consulta a página de origem.");
  }
  if (!url) badRequest("A página respondeu, mas não foi encontrada uma ligação de vídeo compatível. Isto não confirma que a câmara esteja offline.");
  return { kind: "video" as const, url: await authorizeBeachcamFeed(url), origin: "provider_page" as const, resolvedAt: new Date().toISOString() };
}

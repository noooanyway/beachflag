import { extractProviderFeed, providerPage, safePreviewUrl } from "@/domain/cameras/feed";
import { badRequest } from "@/lib/api/errors";

interface PreviewCamera {
  streamUrl: string | null;
  snapshotUrl: string | null;
  sourcePageUrl: string | null;
  usagePermission: string;
}

export async function resolveCameraFeed(camera: PreviewCamera) {
  if (camera.usagePermission === "denied") badRequest("Esta fonte está marcada como utilização não autorizada.");
  if (camera.streamUrl) {
    const url = safePreviewUrl(camera.streamUrl);
    if (!url) badRequest("Ligação de vídeo inválida.");
    return { kind: "video" as const, url, origin: "configured" as const, resolvedAt: new Date().toISOString() };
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
  const url = extractProviderFeed(page.toString(), html);
  if (!url) badRequest("A página respondeu, mas não foi encontrada uma ligação de vídeo compatível. Isto não confirma que a câmara esteja offline.");
  return { kind: "video" as const, url, origin: "provider_page" as const, resolvedAt: new Date().toISOString() };
}

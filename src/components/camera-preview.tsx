"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { cameraProviderLink, classifyFeed, type FeedSignals } from "@/domain/cameras/feed";
import { visionDisplay } from "@/domain/ml/vision";
import { formatFlagColor, formatRelativeTime } from "@/lib/ui/format";

interface Feed { kind: "video" | "image" | "embed"; url: string; origin: string; resolvedAt: string }
export interface CameraVisionObservation {
  flagColor: string; confidence: number; observedAt: Date | string; modelVersion: string | null; simulated: boolean;
}
const emptySignals = (): FeedSignals => ({ paused: true, hasFrame: false, lastProgressAt: null, now: Date.now(), programDateTime: null, isLive: null });

export function CameraPreview({ cameraId, sourcePageUrl, usagePermission, observation, autoStart = false, publicBeachId }: {
  cameraId?: string; sourcePageUrl: string | null; usagePermission: string; observation: CameraVisionObservation | null; autoStart?: boolean; publicBeachId?: string;
}) {
  const router = useRouter();
  const [resolvedFeed, setFeed] = useState<Feed | null>(null);
  const feed = usagePermission === "denied" ? null : resolvedFeed;
  const [loading, setLoading] = useState(autoStart && usagePermission !== "denied");
  const [error, setError] = useState<string | null>(null);
  const [signals, setSignals] = useState<FeedSignals>(emptySignals);
  const [dimensions, setDimensions] = useState("");
  const [imageLoaded, setImageLoaded] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const requestRef = useRef<AbortController | null>(null);
  const requestSequence = useRef(0);

  useEffect(() => () => { requestRef.current?.abort(); }, []);
  useEffect(() => {
    if (!feed || feed.kind !== "video") return;
    const video = videoRef.current;
    if (!video) return;
    let disposed = false;
    let hls: import("hls.js").default | undefined;
    let lastTime = 0;
    let lastProgressAt: number | null = null;
    let hasProgressed = false;
    let mediaFailed = false;
    let isLive: boolean | null = null;
    let fragmentClock: { start: number; time: number } | null = null;
    const started = Date.now();
    const onError = () => { mediaFailed = true; setError(publicBeachId ? "Não foi possível reproduzir a câmara aqui. Atualiza a ligação ou consulta a página do fornecedor; a câmara pode continuar disponível nessa página." : "O navegador não conseguiu reproduzir esta ligação. Pode estar expirada, bloqueada pelo fornecedor (CORS) ou indisponível. Isto não prova que a câmara esteja offline."); };
    video.addEventListener("error", onError);
    async function open() {
      try {
        const isHls = new URL(feed!.url).pathname.toLowerCase().endsWith(".m3u8");
        if (isHls) {
          const { default: Hls } = await import("hls.js");
          if (disposed) return;
          // A native "maybe" is not proof of working HLS (notably on Windows).
          // Prefer the tested MSE player; retain native playback where MSE is absent.
          if (!Hls.isSupported()) {
            if (!video!.canPlayType("application/vnd.apple.mpegurl")) throw new Error("Este navegador não suporta este formato de transmissão.");
            video!.src = feed!.url;
            void video!.play().catch(() => undefined);
            return;
          }
          hls = new Hls({ maxBufferLength: 20, backBufferLength: 10 });
          hls.on(Hls.Events.LEVEL_LOADED, (_, data) => { isLive = data.details.live; });
          hls.on(Hls.Events.FRAG_CHANGED, (_, data) => {
            fragmentClock = data.frag.programDateTime === null ? null : { start: data.frag.start, time: data.frag.programDateTime };
          });
          hls.on(Hls.Events.ERROR, (_, data) => { if (data.fatal) { onError(); hls?.destroy(); } });
          hls.on(Hls.Events.MANIFEST_PARSED, () => { void video!.play().catch(() => undefined); });
          hls.loadSource(feed!.url); hls.attachMedia(video!);
        } else {
          video!.src = feed!.url;
          void video!.play().catch(() => undefined);
        }
      } catch (failure) {
        if (!disposed) { mediaFailed = true; setError(failure instanceof Error ? failure.message : "Não foi possível iniciar o leitor."); }
      }
    }
    void open();
    const timer = window.setInterval(() => {
      const now = Date.now();
      const advanced = video.currentTime > lastTime + 0.02;
      if (advanced && !video.seeking && !video.paused) { lastProgressAt = now; hasProgressed = true; }
      lastTime = video.currentTime;
      if (video.readyState < 2 && now - started > 30_000 && !mediaFailed) onError();
      setSignals({ error: mediaFailed, now, hasFrame: video.readyState >= 2 && video.videoWidth > 0,
        paused: video.paused || video.ended, lastProgressAt: hasProgressed ? lastProgressAt : null, isLive,
        programDateTime: fragmentClock ? fragmentClock.time + (video.currentTime - fragmentClock.start) * 1000 : null });
      setDimensions(video.videoWidth ? `${video.videoWidth} × ${video.videoHeight}` : "");
    }, 1000);
    return () => {
      disposed = true; window.clearInterval(timer); hls?.destroy();
      video.removeEventListener("error", onError); video.pause(); video.removeAttribute("src"); video.load();
    };
  }, [feed, publicBeachId]);

  // ML timestamps must expire even when the operator leaves the page open.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 5000); return () => window.clearInterval(timer); }, []);
  const vision = visionDisplay(observation, now);
  const health = classifyFeed(signals);

  const requestFeed = useCallback(async (controller: AbortController, sequence: number) => {
    try {
      const response = await fetch(publicBeachId ? `/api/beaches/${publicBeachId}/cameras/${cameraId}/preview` : cameraId ? `/api/admin/cameras/${cameraId}/preview` : "/api/admin/cameras/discovery/preview", {
        method: publicBeachId ? "GET" : "POST", signal: controller.signal, cache: "no-store",
        ...(!cameraId ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sourcePageUrl }) } : {}),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Não foi possível obter a ligação de pré-visualização.");
      if (sequence === requestSequence.current) setFeed(payload.feed);
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : "Falha ao consultar a fonte.");
    } finally { if (sequence === requestSequence.current) setLoading(false); }
  }, [cameraId, sourcePageUrl, publicBeachId]);
  useEffect(() => {
    if (!autoStart || usagePermission === "denied") return;
    const controller = new AbortController(); requestRef.current = controller;
    const sequence = ++requestSequence.current;
    void requestFeed(controller, sequence);
    return () => controller.abort();
  }, [autoStart, usagePermission, requestFeed]);
  function start() {
    requestRef.current?.abort();
    const controller = new AbortController(); requestRef.current = controller;
    const sequence = ++requestSequence.current;
    setFeed(null); setLoading(true); setError(null); setImageLoaded(false); setDimensions(""); setSignals(emptySignals());
    void requestFeed(controller, sequence);
  }
  function stop() {
    requestSequence.current++; requestRef.current?.abort(); setFeed(null); setLoading(false); setError(null);
  }

  return <section aria-label={publicBeachId ? "Visualização da câmara" : "Pré-visualização e análise da câmara"} className={`grid gap-5 rounded-lg border border-ocean-100 bg-white p-5 shadow-sm ${publicBeachId ? "" : "lg:grid-cols-[minmax(0,480px)_1fr]"}`}>
    <div className="grid content-start gap-3">
      <h2 className="text-lg font-semibold text-ocean-900">Pré-visualização da câmara</h2>
      <div className="flex aspect-video items-center justify-center overflow-hidden rounded-lg bg-slate-950 text-center text-sm text-slate-300">
        {feed?.kind === "embed" ? <iframe key={feed.url} className="h-full w-full border-0" src={feed.url} title="Leitor oficial da câmara" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /> : feed?.kind === "video" ? <video ref={videoRef} className="h-full w-full object-contain" controls muted playsInline aria-label="Vídeo da câmara" /> : feed?.kind === "image" ?
          // A direct camera image must not be sent through Next's image optimizer.
          // eslint-disable-next-line @next/next/no-img-element
          <img alt="Imagem atual obtida da ligação da câmara, atualidade por verificar" className="h-full w-full object-contain" src={feed.url} onLoad={() => setImageLoaded(true)} onError={() => setError("Não foi possível carregar a imagem da câmara.")} /> :
          <p className="p-5">{loading ? "A consultar a ligação do fornecedor…" : "Abre a pré-visualização para testar a fonte."}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="rounded bg-ocean-700 px-3 py-2 text-sm font-semibold text-white disabled:bg-slate-400" onClick={start} disabled={loading || usagePermission === "denied"}>{feed ? "Renovar ligação e testar" : "Abrir pré-visualização"}</button>
        {(feed || loading) && <button className="rounded border px-3 py-2 text-sm" type="button" onClick={stop}>Parar pré-visualização</button>}
        {sourcePageUrl && <a className="self-center text-sm text-ocean-700 underline" href={cameraProviderLink(sourcePageUrl)!} target="_blank" rel="noreferrer">Abrir no fornecedor</a>}
      </div>
      {usagePermission === "denied" && <p className="text-sm text-red-700">Pré-visualização desativada: utilização não autorizada.</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {feed && <div aria-live="polite" className="grid gap-1 rounded border bg-slate-50 p-3 text-sm text-slate-700">
        <p className="font-semibold">{feed.kind === "embed" ? "Leitor oficial incorporado — reprodução por confirmar" : feed.kind === "image" ? (error ? "Imagem indisponível" : imageLoaded ? "Imagem carregada" : "A carregar imagem") : health.label}{dimensions ? ` · ${dimensions}` : ""}</p>
        {feed.kind === "embed" && <p>{publicBeachId ? "A reprodução depende do leitor do fornecedor. Pode ser necessário carregar em reproduzir; a disponibilidade e a atualidade da imagem não estão confirmadas." : "Confirma o vídeo no leitor. A aplicação não consegue medir a reprodução nem extrair imagens deste iframe para ML. O YouTube pode pedir interação ou impedir a incorporação."}</p>}
        {feed.kind === "image" && <p>Imagem pontual, sem atualização automática. Usa «Renovar ligação e testar» para obter uma nova ligação; não é uma transmissão de vídeo.</p>}
        {feed.kind === "video" && <p>{signals.isLive === true ? "O manifesto indica uma transmissão live." : signals.isLive === false ? "O manifesto indica vídeo gravado." : "Tipo live/gravado por confirmar."}</p>}
        <p>{signals.programDateTime !== null && signals.programDateTime <= signals.now + 60_000 ? `Data indicada pela transmissão: ${new Date(signals.programDateTime).toLocaleString("pt-PT")}.` : "Atualidade da imagem não verificada: sem data de transmissão fiável."}</p>
        {feed.kind === "video" && signals.lastProgressAt !== null && <p>Último avanço detetado: {new Date(signals.lastProgressAt).toLocaleTimeString("pt-PT")}.</p>}
        <p>{publicBeachId ? "Estado de reprodução nesta sessão. A câmara não confirma a bandeira atual." : "Teste nesta sessão do painel. Não existe monitorização em segundo plano."}</p>
      </div>}
      <p className="text-xs leading-5 text-slate-500">Um vídeo a avançar pode repetir imagens antigas. O diagnóstico verifica reprodução e, quando existe, a data indicada pelo fornecedor; não garante a hora real de captação nem a visibilidade da bandeira.</p>
    </div>
    {!publicBeachId && <div className="grid content-start gap-3 rounded-lg border border-dashed border-ocean-200 bg-ocean-50 p-4">
      <h2 className="text-lg font-semibold text-ocean-900">Bandeira observada pela câmara</h2>
      <p className="font-semibold text-ocean-900">{vision.label}</p>
      <button className="w-fit rounded border border-ocean-200 px-3 py-2 text-sm text-ocean-800" type="button" onClick={() => router.refresh()}>Atualizar observações</button>
      {observation && !vision.simulated && <>
        <p>{vision.stale ? "Última cor observada" : "Cor indicada pela análise"}: <strong>{formatFlagColor(observation.flagColor)}</strong></p>
        <p className="text-sm">Confiança do modelo: {Math.round(observation.confidence * 100)}% · {formatRelativeTime(observation.observedAt)}</p>
        <p className="text-xs text-slate-600">Modelo: {observation.modelVersion ?? "Não identificado"}</p>
      </>}
      <p className="text-sm leading-6 text-slate-700">O fornecedor de visão real ainda não está ligado. Este espaço apresenta observações ML guardadas, quando existirem. Abrir o vídeo não executa deteção de cores nem altera a bandeira pública.</p>
      <p className="text-xs leading-5 text-slate-600">A análise futura deverá usar uma imagem recente, a zona do mastro e limites mínimos de qualidade e confiança. A observação da câmara será mais uma fonte no motor de confiança.</p>
    </div>}
  </section>;
}

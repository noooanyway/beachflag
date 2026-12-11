"use client";

import { useEffect, useState } from "react";
import { seasonStatus } from "@/domain/conditions/official";
import type { OfficialBeachInformation } from "@/lib/conditions/official";

const displayDate = (value: string) => new Date(`${value}T12:00:00Z`).toLocaleDateString("pt-PT", { timeZone: "UTC" });
const clock = (value: number, timezone: string) => new Date(value).toLocaleString("pt-PT", { timeZone: timezone, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const number = (value: number, digits = 1) => value.toLocaleString("pt-PT", { maximumFractionDigits: digits });
const LEVEL_LABELS = { yellow: "Amarelo", orange: "Laranja", red: "Vermelho" };
const LEVEL_STYLES = { yellow: "border-yellow-300 bg-yellow-50", orange: "border-orange-300 bg-orange-50", red: "border-red-300 bg-red-50" };

export function BeachInformation({ beach }: { beach: { id: string; municipality: string | null; latitude: number; longitude: number } }) {
  const [information, setInformation] = useState<OfficialBeachInformation | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [now, setNow] = useState(Date.now);
  const timezone = beach.longitude < -24 ? "Atlantic/Azores" : beach.longitude < -15 ? "Atlantic/Madeira" : "Europe/Lisbon";
  useEffect(() => {
    const controller = new AbortController();
    let running = false;
    async function refresh() {
      if (running) return;
      running = true;
      try {
        const response = await fetch(`/api/beaches/${beach.id}/information`, { signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw new Error("information unavailable");
        const body = await response.json();
        if (!controller.signal.aborted) { setInformation(body.information); setFailed(false); setNow(Date.now()); }
      } catch { if (!controller.signal.aborted) setFailed(true); }
      finally { running = false; if (!controller.signal.aborted) setLoading(false); }
    }
    void refresh();
    const refreshTimer = window.setInterval(() => { if (!document.hidden) void refresh(); }, 5 * 60_000);
    const clockTimer = window.setInterval(() => setNow(Date.now()), 30_000);
    const visible = () => { if (!document.hidden) { setNow(Date.now()); void refresh(); } };
    document.addEventListener("visibilitychange", visible);
    return () => { controller.abort(); window.clearInterval(refreshTimer); window.clearInterval(clockTimer); document.removeEventListener("visibilitychange", visible); };
  }, [beach.id, attempt]);
  const age = information ? now - Date.parse(information.fetchedAt) : Infinity;
  const recent = !failed && age >= -60_000 && age <= 10 * 60_000;
  const apa = recent ? information?.apa : null;
  const warnings = recent ? information?.warnings : null;
  const activeWarnings = warnings?.warnings.filter((warning) => warning.endsAt > now) ?? [];
  const tideCandidate = recent ? information?.tide : null;
  const tide = tideCandidate && tideCandidate.observedAt <= now + 60_000 && now - tideCandidate.observedAt <= 30 * 60_000 ? tideCandidate : null;
  const observationCandidate = recent ? information?.flagAiObservation : null;
  const observation = observationCandidate && now - observationCandidate.observedAt <= 2 * 3600_000 ? observationCandidate : null;
  const analysis = apa ? information?.waterAnalysis : null;
  const historicalAnalysis = analysis ? now - Date.parse(`${analysis.sampledOn}T00:00:00Z`) > 30 * 86400_000 : false;
  return <section id="informacao" className="grid min-w-0 gap-6 rounded-xl border border-ocean-100 bg-white p-5 shadow-sm sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl font-semibold text-ocean-900">Informação oficial da praia</h2><button className="rounded border px-3 py-2 text-sm text-ocean-800" type="button" disabled={loading} onClick={() => { setLoading(true); setAttempt((value) => value + 1); }}>Atualizar informação oficial</button></div>
    {loading && <p role="status" className="text-sm text-slate-600">A consultar APA, IPMA e Instituto Hidrográfico…</p>}
    {(!loading && (!recent || !apa)) && <p className="rounded bg-slate-50 p-3 text-sm text-slate-600">Informação da APA indisponível para esta praia nesta consulta. Confirma os dados na fonte oficial.</p>}
    <dl className="grid gap-4 text-sm sm:grid-cols-2"><div><dt className="text-slate-500">Concelho</dt><dd className="font-medium">{beach.municipality ?? "Por confirmar"}</dd></div><div><dt className="text-slate-500">Coordenadas da praia</dt><dd>{beach.latitude.toFixed(5)}, {beach.longitude.toFixed(5)}</dd></div></dl>
    <div className="grid gap-5 lg:grid-cols-2">
      <section className="grid content-start gap-3" aria-label="Época balnear e equipamentos">
        <h3 className="text-lg font-semibold text-ocean-900">Época balnear e equipamentos</h3>
        <p className="text-sm font-medium">{seasonStatus(apa?.seasonStart ?? null, apa?.seasonEnd ?? null, now, timezone)}</p>
        {apa?.seasonStart && apa.seasonEnd && <p className="text-sm text-slate-600">Calendário divulgado: {displayDate(apa.seasonStart)} a {displayDate(apa.seasonEnd)}.</p>}
        <p className="text-sm text-slate-600">Vigilância neste momento: confirma no local. O calendário e os equipamentos indicados pela APA não garantem que os serviços estejam disponíveis hoje.</p>
        {apa && <dl className="grid grid-cols-2 gap-3 text-sm">{apa.equipment.map((item) => <div key={item.label} className="rounded-lg bg-ocean-50 p-3"><dt className="text-xs leading-5 text-slate-600">{item.label}</dt><dd className="mt-1 font-semibold text-ocean-900">{item.available === true ? "Sim, no catálogo" : item.available === false ? "Não assinalado" : "Por confirmar"}</dd></div>)}</dl>}
        {apa?.cliffRisk && <p className="rounded border border-amber-200 bg-amber-50 p-3 text-sm">A APA assinala risco de derrocada de arribas. Respeita a sinalização e os afastamentos indicados no local.</p>}
        {apa?.works && <p className="rounded border border-amber-200 bg-amber-50 p-3 text-sm">Obras assinaladas no catálogo da APA. Confirma as condições de acesso na fonte oficial e no local.</p>}
      </section>
      <div className="grid content-start gap-5">
        <section className="grid gap-2 rounded-lg border p-4" aria-label="Qualidade da água publicada pela APA"><h3 className="text-lg font-semibold text-ocean-900">Qualidade da água</h3>
          {apa?.restriction && <div className="rounded border border-red-300 bg-red-50 p-3 text-sm"><p className="font-semibold">Desaconselhamento ou interdição assinalado pela APA</p><p>{apa.restriction}</p><p>Confirma a situação e os editais na fonte oficial.</p></div>}
          {analysis ? <><p className="font-semibold">Última análise publicada: {analysis.result}</p><p className="text-sm">Data da análise: {displayDate(analysis.sampledOn)}{historicalAnalysis ? " · Registo histórico" : ""}</p></> : <p className="text-sm text-slate-600">Última análise com data: indisponível nesta consulta.</p>}
          <p className="text-sm">Classificação anual divulgada: <strong>{apa?.classification ?? "Por confirmar"}</strong></p>
          {apa?.seasonStart && <p className="text-xs text-slate-600">Catálogo da época {apa.seasonStart.slice(0, 4)}. A classificação anual resume várias épocas; não é uma análise da água neste momento.</p>}
          <p className="text-xs leading-5 text-slate-600">Uma análise publicada não confirma as condições de hoje nem a ausência de interdições. Consulta as indicações oficiais e os editais locais.</p>
          <a className="text-sm font-semibold text-ocean-800 underline" href={apa?.sourceUrl ?? "https://infoagua.apambiente.pt/pt/praias"} target="_blank" rel="noreferrer">Consultar praia e análises na APA ↗</a>
        </section>
        <section className="grid gap-3" aria-label="Avisos meteorológicos oficiais"><h3 className="text-lg font-semibold text-ocean-900">Avisos oficiais do IPMA</h3>
          <p className="text-xs leading-5 text-slate-600">Avisos regionais, não específicos desta praia. {warnings?.regions.join(" · ")}</p>
          {!warnings || warnings.state !== "available" ? <p className="text-sm text-slate-600">Avisos regionais por confirmar. A ausência de dados aqui não significa ausência de avisos.</p> : activeWarnings.length ? activeWarnings.map((warning, index) => <article key={`${warning.type}-${warning.startsAt}-${warning.region}-${index}`} className={`grid gap-1 rounded-lg border p-3 text-sm ${LEVEL_STYLES[warning.level]}`}><p className="font-semibold">{warning.type} · {LEVEL_LABELS[warning.level]} · {warning.startsAt > now ? "Previsto" : "Em vigor"}</p><p>{warning.region} · {clock(warning.startsAt, timezone)} a {clock(warning.endsAt, timezone)}</p><p>{warning.text}</p></article>) : <p className="text-sm">Sem avisos de nível amarelo, laranja ou vermelho no período divulgado para esta região.</p>}
          <a href="https://www.ipma.pt/pt/otempo/prev-sam/" className="text-sm text-ocean-800 underline" target="_blank" rel="noreferrer">Ver avisos e regiões no IPMA ↗</a>
        </section>
        <section className="grid gap-2 rounded-lg bg-ocean-50 p-4" aria-label="Nível do mar e marés"><h3 className="text-lg font-semibold text-ocean-900">Nível do mar e marés</h3>
          {tide ? <><p className="font-semibold">{number(tide.heightMeters, 2)} m acima do Zero Hidrográfico</p><p className="text-sm">Observado em {tide.station}, a {number(tide.distanceMeters / 1000)} km da praia · {clock(tide.observedAt, timezone)}.</p><p className="text-xs leading-5 text-slate-600">Fonte: Instituto Hidrográfico, observação provisória L1 sem controlo de qualidade. É o nível na estação, não a profundidade na praia nem uma previsão de maré. Não usar para navegação.</p></> : <p className="text-sm text-slate-600">Sem observação recente de um marégrafo num raio de 30 km. Isto não indica o estado da maré.</p>}
          <p className="text-xs text-slate-600">Horários de preia-mar e baixa-mar ainda sem integração automática.</p>
          <a className="text-sm text-ocean-800 underline" href="https://www.hidrografico.pt/paginas-genericas/dt/doc/previsao-oceanografica/" target="_blank" rel="noreferrer">Consultar previsões oficiais de marés ↗</a>
          {tide && <a className="text-xs text-ocean-800 underline" href="https://ogcapi.hidrografico.pt/collections/tide_obs_nrt" target="_blank" rel="noreferrer">Fonte e estações maregráficas do IH ↗</a>}
        </section>
        {observation && <section className="grid gap-2 rounded-lg border p-4" aria-label="Observação meteorológica via FLAG AI"><h3 className="font-semibold text-ocean-900">Observação meteorológica · FLAG AI / IPMA</h3><p className="text-lg font-semibold">{number(observation.temperature)} °C</p><p className="text-sm">{observation.station} · {number(observation.stationDistanceKm)} km da praia · {clock(observation.observedAt, timezone)}</p>{observation.pressure !== null && <p className="text-sm">Pressão: {number(observation.pressure)} hPa</p>}<a className="text-xs text-ocean-800 underline" href={observation.source} target="_blank" rel="noreferrer">Observação da estação IPMA, obtida através do FLAG AI ↗</a></section>}
      </div>
    </div>
    <footer className="grid gap-2 border-t pt-4 text-xs leading-5 text-slate-600">{information && <p>Consulta: {clock(Date.parse(information.fetchedAt), timezone)}. APA, IPMA e marégrafos: dados reutilizados até cinco minutos; a página da última análise, até uma hora. Os horários são apresentados na hora local da praia. As fontes podem falhar de forma independente.</p>}<a className="w-fit font-semibold text-ocean-800 underline" href={`https://www.openstreetmap.org/?mlat=${beach.latitude}&mlon=${beach.longitude}#map=17/${beach.latitude}/${beach.longitude}`} target="_blank" rel="noreferrer">Ver localização no mapa ↗</a></footer>
  </section>;
}

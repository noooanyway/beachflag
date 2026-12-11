"use client";

import { useEffect, useState } from "react";
import { compassDirection, conditionsExpired, currentForecast, weatherDescription, type BeachConditions } from "@/domain/conditions/forecast";

const number = (value: number | null | undefined, unit = "", digits = 1) => value === null || value === undefined ? "—" : `${value.toLocaleString("pt-PT", { maximumFractionDigits: digits })}${unit ? ` ${unit}` : ""}`;
const time = (value: number, timezone: string) => new Date(value).toLocaleString("pt-PT", { timeZone: timezone, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export function BeachConditionsPanel({ beachId }: { beachId: string }) {
  const [conditions, setConditions] = useState<BeachConditions | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(Date.now);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    async function refresh() {
      try {
        const response = await fetch(`/api/beaches/${beachId}/conditions`, { signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw new Error("conditions unavailable");
        const payload = await response.json();
        if (!controller.signal.aborted) { setConditions(payload.conditions); setFailed(false); setNow(Date.now()); }
      } catch { if (!controller.signal.aborted) setFailed(true); }
      finally { if (!controller.signal.aborted) setLoading(false); }
    }
    void refresh();
    const refreshTimer = window.setInterval(() => { if (!document.hidden) void refresh(); }, 5 * 60_000);
    const clockTimer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => { controller.abort(); window.clearInterval(refreshTimer); window.clearInterval(clockTimer); };
  }, [beachId, attempt]);
  const expired = !conditions || conditionsExpired(conditions.fetchedAt, now);
  const current = !expired && !failed ? currentForecast(conditions.hours, now) : null;
  const hours = !expired && !failed ? conditions.hours.filter((point) => point.time > now).filter((_, index) => index % 3 === 0).slice(0, 8) : [];
  const timezone = conditions?.timezone ?? "Europe/Lisbon";
  return <section id="condicoes" className="grid min-w-0 gap-5 rounded-xl border border-ocean-100 bg-white p-5 shadow-sm sm:p-6">
    <div className="flex flex-wrap items-start justify-between gap-3"><div>
      <p className="text-xs font-semibold uppercase tracking-wider text-ocean-700">Previsão por modelos · Open-Meteo</p>
      <h2 className="mt-1 text-2xl font-semibold text-ocean-900">Tempo e mar</h2>
      <p className="mt-2 text-sm text-slate-600">{loading ? "A consultar previsões…" : current ? `${weatherDescription(current.weatherCode)} · hora prevista: ${time(current.time, timezone)}` : "Sem previsão recente disponível"}</p>
    </div><button className="rounded-md border px-3 py-2 text-sm font-medium text-ocean-800" type="button" onClick={() => { setLoading(true); setAttempt((value) => value + 1); }} disabled={loading}>Atualizar condições</button></div>
    {(failed || (conditions && !current)) && <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Não foi possível obter condições recentes. Tenta novamente mais tarde.</p>}
    <div className="grid gap-5 lg:grid-cols-2">
      <div><h3 className="mb-3 text-lg font-semibold text-ocean-900">Tempo</h3>
        {conditions && !conditions.weatherAvailable && <p className="mb-2 text-sm text-slate-600">Previsão meteorológica indisponível.</p>}
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Metric label="Temperatura do ar" value={number(current?.airTemperature, "°C")} />
          <Metric label="Sensação térmica" value={number(current?.apparentTemperature, "°C")} />
          <Metric label="Índice UV" value={number(current?.uvIndex)} />
          <Metric label="Vento" value={number(current?.windSpeed, "km/h")} />
          <Metric label="Rajadas" value={number(current?.windGusts, "km/h")} />
          <Metric label="Vento de" value={compassDirection(current?.windDirection ?? null)} />
          <Metric label="Probabilidade de chuva" value={number(current?.precipitationProbability, "%", 0)} />
        </dl></div>
      <div><h3 className="mb-3 text-lg font-semibold text-ocean-900">Mar</h3>
        {conditions && !conditions.marineAvailable && <p className="mb-2 text-sm text-slate-600">Previsão marítima indisponível para este ponto.</p>}
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Metric label="Água à superfície" value={number(current?.seaTemperature, "°C")} />
          <Metric label="Altura das ondas" value={number(current?.waveHeight, "m")} />
          <Metric label="Período das ondas" value={number(current?.wavePeriod, "s")} />
          <Metric label="Ondas de" value={compassDirection(current?.waveDirection ?? null)} />
          <Metric label="Ondulação de largo" value={number(current?.swellHeight, "m")} />
          <Metric label="Período da ondulação" value={number(current?.swellPeriod, "s")} />
        </dl></div>
    </div>
    {!!hours.length && <details className="min-w-0"><summary className="cursor-pointer font-semibold text-ocean-800">Evolução nas próximas 24 horas</summary>
      <div className="mt-3 overflow-x-auto"><table className="w-full text-left text-sm"><caption className="sr-only">Previsão de três em três horas, hora local da praia</caption>
        <thead className="border-b text-slate-600"><tr>{["Hora", "Ar", "Água", "Vento", "De", "Ondas", "Período", "Chuva"].map((label) => <th className="whitespace-nowrap px-3 py-2" scope="col" key={label}>{label}</th>)}</tr></thead>
        <tbody>{hours.map((point) => <tr key={point.time} className="border-b border-slate-100"><th scope="row" className="whitespace-nowrap px-3 py-3 font-medium">{time(point.time, timezone)}</th>{[number(point.airTemperature, "°C"), number(point.seaTemperature, "°C"), number(point.windSpeed, "km/h"), compassDirection(point.windDirection), number(point.waveHeight, "m"), number(point.wavePeriod, "s"), number(point.precipitationProbability, "%", 0)].map((value, index) => <td className="whitespace-nowrap px-3 py-3" key={index}>{value}</td>)}</tr>)}</tbody>
      </table></div></details>}
    <div className="grid gap-2 border-t pt-4 text-xs leading-5 text-slate-600">
      {conditions && <p>Consulta: {time(Date.parse(conditions.fetchedAt), timezone)} · hora local: {timezone}. Atualização automática enquanto esta página está aberta; dados da fonte reutilizados durante até 15 minutos.</p>}
      <p>Estimativas para a região da praia, não medições no areal. Vento e ondas indicam a direção de onde vêm. A temperatura superficial do mar pode diferir da água junto à costa; as ondas não representam a rebentação local nem as correntes de retorno.</p>
      {conditions?.marineGrid && <p>Ponto do modelo marítimo: {conditions.marineGrid.latitude.toFixed(3)}, {conditions.marineGrid.longitude.toFixed(3)}. Em estuários, as condições no mar podem diferir das condições locais.</p>}
      <p>Consulta também a informação oficial da praia, a qualidade da água e as observações de marégrafos abaixo. Previsões não determinam a bandeira nem substituem a sinalização oficial.</p>
      <div className="flex flex-wrap gap-4"><a className="underline" href="https://open-meteo.com/" target="_blank" rel="noreferrer">Dados meteorológicos e marítimos: Open-Meteo</a><a className="underline" href="https://open-meteo.com/en/licence" target="_blank" rel="noreferrer">Licença CC BY 4.0</a><a className="underline" href="https://www.ipma.pt/pt/otempo/prev-sam/" target="_blank" rel="noreferrer">Consultar avisos oficiais do IPMA ↗</a></div>
    </div>
  </section>;
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg bg-ocean-50 p-3"><dt className="text-xs leading-5 text-slate-600">{label}</dt><dd className="mt-1 text-lg font-semibold text-ocean-900">{value}</dd></div>;
}

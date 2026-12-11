"use client";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { CAMERA_PRECISION_LABELS, CAMERA_MAP_STATUS_LABELS, filterCameraMapItems, type CameraMapItem } from "@/domain/cameras/map";
import { AdminCameraPreview } from "./admin-camera-preview";
import { formatRelativeTime } from "@/lib/ui/format";
import { cameraProviderLink } from "@/domain/cameras/feed";
import { cameraAssociationExclusion } from "@/domain/cameras/discovery";

const CameraMap = dynamic(() => import("./admin-camera-map"), { ssr: false, loading: () => <p role="status">A carregar mapa de câmaras…</p> });
export function AdminCameraMapExplorer({ items, initialSelectedId = null }: { items: CameraMapItem[]; initialSelectedId?: string | null }) {
  const [filters, setFilters] = useState({ query: "", provider: "", status: "", precision: "", region: "", scope: "" });
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId);
  const filtered = useMemo(() => filterCameraMapItems(items, filters), [items, filters]);
  const providers = useMemo(() => [...new Set(items.map((item) => item.provider))].sort(), [items]);
  const selected = filtered.find((item) => item.id === selectedId);
  const located = filtered.filter((item) => item.latitude !== null && item.longitude !== null).length;
  function choose(key: keyof typeof filters, value: string) { setFilters((current) => ({ ...current, [key]: value })); }
  return <div className="grid min-w-0 gap-4">
    <p className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">Os pontos podem indicar a praia ou um local divulgado pelo fornecedor, não a posição física da câmara. Só os pontos marcados como posição física confirmada foram assinalados dessa forma na revisão administrativa. Uma câmara ativa no catálogo não significa que esteja a transmitir.</p>
    <div className="grid gap-3 rounded-xl border bg-white p-4 sm:grid-cols-2 lg:grid-cols-3" role="search" aria-label="Filtrar mapa de câmaras">
      <label className="grid gap-1 text-sm">Pesquisar no mapa<input className="rounded border p-2" value={filters.query} onChange={(e) => choose("query", e.target.value)} placeholder="Câmara, praia, concelho ou fornecedor" /></label>
      {([
        ["provider", "Fornecedor", Object.fromEntries(providers.map((provider) => [provider, provider]))],
        ["status", "Revisão da fonte", CAMERA_MAP_STATUS_LABELS],
        ["precision", "Origem da localização", CAMERA_PRECISION_LABELS],
        ["region", "Região do ponto", { continent: "Continente", azores: "Açores", madeira: "Madeira", other: "Outras regiões", missing: "Sem coordenadas" }],
        ["scope", "Registo", { registered: "Registadas na aplicação", discovered: "Fontes por associar" }],
      ] as const).map(([key, label, options]) => <label key={key} className="grid gap-1 text-sm">{label}<select aria-label={label} className="rounded border p-2" value={filters[key]} onChange={(e) => choose(key, e.target.value)}><option value="">Todos</option>{Object.entries(options).map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select></label>)}
      <button type="button" className="w-fit rounded border px-3 py-2 text-sm" onClick={() => setFilters({ query: "", provider: "", status: "", precision: "", region: "", scope: "" })}>Limpar filtros</button>
    </div>
    <p role="status" className="text-sm text-slate-700">{filtered.length} {filtered.length === 1 ? "fonte" : "fontes"} nos resultados · {located} no mapa · {filtered.length - located} sem coordenadas · {filtered.filter((item) => item.precision === "confirmed").length} posições confirmadas</p>
    <CameraMap items={filtered} selectedId={selected?.id ?? null} onSelect={setSelectedId} />
    <section id="camera-map-detail" className="grid min-w-0 scroll-mt-4 gap-3" aria-label="Transmissão da câmara selecionada">
      <h2 className="text-xl font-semibold text-ocean-900">{selected ? `Câmara selecionada: ${selected.name}` : "Câmara selecionada"}</h2>
      {selected ? <>
        {cameraAssociationExclusion(selected.sourcePageUrl) && <p className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-900">Associação inadequada: {cameraAssociationExclusion(selected.sourcePageUrl)!.reason} O registo histórico deve manter-se inativo.</p>}
        {!selected.cameraId && <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">Fonte por associar: podes testar o vídeo aqui. Para guardar amostras e observações, <a className="underline" href={`/admin/cameras/new?source=${encodeURIComponent(selected.sourcePageUrl ?? "")}`}>associa a fonte à praia correta</a>. A pré-visualização não cria uma associação nem altera a bandeira.</p>}
        <AdminCameraPreview key={selected.id} cameraId={selected.cameraId ?? undefined} sourcePageUrl={selected.sourcePageUrl} usagePermission={selected.usagePermission} observation={selected.vision ?? null} autoStart />
      </> : <div className="rounded-xl border bg-white p-5 text-sm text-slate-600">Seleciona uma câmara no mapa ou na lista. O vídeo aparece aqui e tenta iniciar sem som; podes parar ou renovar a ligação.</div>}
    </section>
    <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(240px,0.7fr)_minmax(0,1.3fr)]">
      <section className="rounded-xl border bg-white p-4" aria-label="Resultados do mapa de câmaras">
        <h2 className="mb-3 text-lg font-semibold">Fontes e localizações</h2>
        <div className="grid max-h-[520px] gap-2 overflow-auto">{filtered.map((item) => <button key={item.id} type="button" aria-pressed={selected?.id === item.id} onClick={() => setSelectedId(item.id)} className={`rounded-lg border p-3 text-left text-sm ${selected?.id === item.id ? "border-ocean-700 bg-ocean-50" : "border-slate-200"}`}>
          <strong className="block">{item.name}</strong><span className="block">{item.provider} · {CAMERA_MAP_STATUS_LABELS[item.status] ?? item.status}</span><span className="block text-xs text-slate-600">{CAMERA_PRECISION_LABELS[item.precision]}</span>
        </button>)}{!filtered.length && <p>Sem fontes para estes filtros.</p>}</div>
      </section>
      <section id="camera-map-metadata" className="min-w-0 scroll-mt-4 rounded-xl border bg-white p-5" aria-label="Detalhe da localização selecionada">
        {!selected ? <p>Seleciona um marcador ou uma fonte da lista para consultar os detalhes. As fontes sem coordenadas continuam acessíveis pela lista.</p> : <div className="grid gap-4">
          <div><h2 className="text-xl font-semibold">{selected.name}</h2><p className="text-sm">{selected.provider} · {CAMERA_MAP_STATUS_LABELS[selected.status] ?? selected.status}</p></div>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">{[
            ["Praia", selected.beachName ?? "Por associar"], ["Concelho", selected.municipality ?? "Não indicado"],
            ["Localização", CAMERA_PRECISION_LABELS[selected.precision]], ["Coordenadas WGS84", selected.latitude !== null && selected.longitude !== null ? `${selected.latitude.toFixed(6)}, ${selected.longitude.toFixed(6)}` : "Por definir"],
            ["Registo", selected.cameraId ? selected.isActive ? "Ativa no catálogo — emissão não verificada" : "Inativa no catálogo" : "Fonte ainda não registada"],
            ["Enquadramento", ({ fixed: "Fixa", cyclic: "Cíclica", rotating: "Rotativa", unknown: "Por confirmar" } as Record<string, string>)[selected.mode] ?? selected.mode],
            ["Bandeira visível", ({ unknown: "Por verificar", visible: "Assinalada como visível", not_visible: "Assinalada como não visível" } as Record<string, string>)[selected.flagVisibility]],
            ["Utilização", ({ unknown: "Por confirmar", allowed: "Autorizada", denied: "Não autorizada" } as Record<string, string>)[selected.usagePermission]],
            ["Ligações configuradas", `${selected.hasVideo ? "Vídeo" : "Sem vídeo direto"} · ${selected.hasImage ? "Imagem" : "Sem imagem direta"}`],
            ["Amostras", `${selected.sampleCount} · última: ${formatRelativeTime(selected.lastSnapshotAt)}`],
          ].map(([label, value]) => <div key={label}><dt className="font-semibold text-slate-800">{label}</dt><dd className="break-words text-slate-600">{value}</dd></div>)}</dl>
          {selected.locationNotes && <p className="whitespace-pre-wrap text-sm">Confirmação da localização: {selected.locationNotes}</p>}
          {selected.notes && <details className="text-sm"><summary className="cursor-pointer font-semibold">Notas da recolha e revisão</summary><p className="mt-2 whitespace-pre-wrap break-words">{selected.notes}</p></details>}
          <div className="flex flex-wrap gap-3 text-sm text-ocean-800 underline">
            <a href={selected.cameraId ? `/admin/cameras/${selected.cameraId}` : `/admin/cameras/new?source=${encodeURIComponent(selected.sourcePageUrl ?? "")}`}>{selected.cameraId ? "Editar localização e rever câmara" : "Associar fonte a uma praia"}</a>
            {selected.sourcePageUrl && <a href={cameraProviderLink(selected.sourcePageUrl)!} target="_blank" rel="noreferrer">Abrir no fornecedor</a>}
            {selected.latitude !== null && selected.longitude !== null && <a href={`https://www.openstreetmap.org/?mlat=${selected.latitude}&mlon=${selected.longitude}#map=18/${selected.latitude}/${selected.longitude}`} target="_blank" rel="noreferrer">Abrir ponto no OpenStreetMap</a>}
          </div>
        </div>}
      </section>
    </div>
  </div>;
}

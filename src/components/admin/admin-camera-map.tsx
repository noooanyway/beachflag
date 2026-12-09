"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import { CAMERA_MAP_STATUS_LABELS, CAMERA_PRECISION_LABELS, type CameraMapItem } from "@/domain/cameras/map";

export default function AdminCameraMap({ items, selectedId, onSelect }: { items: CameraMapItem[]; selectedId: string | null; onSelect: (id: string) => void }) {
  const surface = useRef<HTMLDivElement>(null), canvas = useRef<HTMLDivElement>(null);
  const map = useRef<Leaflet.Map | null>(null), LRef = useRef<typeof Leaflet | null>(null);
  const group = useRef<Leaflet.MarkerClusterGroup | null>(null);
  const markers = useRef(new Map<string, Leaflet.Marker>());
  const [ready, setReady] = useState(false), [error, setError] = useState("");
  const [tilesFailed, setTilesFailed] = useState(false), [pointer, setPointer] = useState("");
  const points = useMemo(() => items.filter((item) => item.latitude !== null && item.longitude !== null), [items]);
  useEffect(() => {
    let disposed = false; let observer: ResizeObserver | undefined;
    const markerIndex = markers.current;
    void (async () => {
      try {
        const L = (await import("leaflet")).default; await import("leaflet.markercluster");
        if (disposed || !canvas.current) return;
        LRef.current = L;
        const instance = L.map(canvas.current, { center: [39.6, -8.1], zoom: 7, maxZoom: 19, scrollWheelZoom: false, zoomControl: false });
        map.current = instance;
        L.control.zoom({ position: "bottomright", zoomInTitle: "Aproximar câmaras", zoomOutTitle: "Afastar câmaras" }).addTo(instance);
        L.control.scale({ imperial: false }).addTo(instance);
        L.tileLayer(process.env.NEXT_PUBLIC_MAP_TILE_URL ?? "https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19, attribution: process.env.NEXT_PUBLIC_MAP_ATTRIBUTION ?? '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        }).on("tileerror", () => { if (!disposed) setTilesFailed(true); }).addTo(instance);
        group.current = L.markerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 38, spiderfyOnMaxZoom: true,
          iconCreateFunction: (cluster) => L.divIcon({ className: "beach-map-cluster", html: `<span>${cluster.getChildCount()}</span>`, iconSize: [42, 42] }),
        }).addTo(instance);
        instance.on("mousemove", (e: Leaflet.LeafletMouseEvent) => setPointer(`${e.latlng.lat.toFixed(6)}, ${e.latlng.lng.toFixed(6)}`));
        observer = new ResizeObserver(() => instance.invalidateSize()); observer.observe(canvas.current);
        setReady(true);
      } catch {
        observer?.disconnect(); map.current?.remove(); map.current = null;
        if (!disposed) setError("Não foi possível carregar o mapa. A lista e os detalhes continuam disponíveis.");
      }
    })();
    return () => { disposed = true; observer?.disconnect(); map.current?.remove(); map.current = null; group.current = null; markerIndex.clear(); };
  }, []);
  useEffect(() => {
    const L = LRef.current, instance = map.current, cluster = group.current;
    if (!ready || !L || !instance || !cluster) return;
    cluster.clearLayers(); markers.current.clear();
    for (const point of points) {
      const content = document.createElement("div"); content.className = "beach-map-popup";
      const heading = document.createElement("strong"); heading.textContent = point.name;
      const info = document.createElement("p"); info.textContent = `${point.provider} · ${CAMERA_MAP_STATUS_LABELS[point.status] ?? point.status}`;
      const precision = document.createElement("p"); precision.textContent = CAMERA_PRECISION_LABELS[point.precision];
      const button = document.createElement("button"); button.type = "button"; button.textContent = "Consultar detalhes abaixo";
      button.className = "rounded border px-3 py-2"; button.onclick = () => { onSelect(point.id); document.getElementById("camera-map-detail")?.scrollIntoView({ behavior: "smooth", block: "start" }); };
      content.append(heading, info, precision, button);
      const status = Object.hasOwn(CAMERA_MAP_STATUS_LABELS, point.status) ? point.status : "unregistered";
      const marker = L.marker([point.latitude!, point.longitude!], {
        title: `${point.name} — ${CAMERA_PRECISION_LABELS[point.precision]}`, alt: point.name,
        icon: L.divIcon({ className: `camera-map-marker camera-map-marker--${status}${point.precision === "confirmed" ? " camera-map-marker--confirmed" : ""}`,
          html: '<span aria-hidden="true">◉</span>', iconSize: [32, 32], iconAnchor: [16, 16] }),
      }).bindPopup(content).on("click", () => onSelect(point.id)).addTo(cluster);
      markers.current.set(point.id, marker);
    }
    if (points.length) instance.fitBounds(points.map((point) => [point.latitude!, point.longitude!] as [number, number]), { padding: [40, 40], maxZoom: 13, animate: false });
  }, [points, ready, onSelect]);
  useEffect(() => {
    const marker = selectedId ? markers.current.get(selectedId) : null;
    if (!marker || !ready || !map.current || !group.current) return;
    map.current.setView(marker.getLatLng(), 17, { animate: false });
    group.current.zoomToShowLayer(marker, () => { if (map.current) marker.openPopup(); });
  }, [selectedId, ready, points]);
  function frame() {
    if (points.length) map.current?.fitBounds(points.map((point) => [point.latitude!, point.longitude!] as [number, number]), { padding: [40, 40], maxZoom: 15 });
  }
  async function fullScreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (surface.current?.requestFullscreen) await surface.current.requestFullscreen();
      else setError("Este navegador não suporta o modo de ecrã inteiro. Podes usar os controlos de zoom.");
    } catch { setError("O navegador não permitiu abrir o mapa em ecrã inteiro."); }
  }
  return <section ref={surface} className="min-w-0 overflow-hidden rounded-xl border bg-white" aria-label="Cartografia de câmaras">
    <div className="flex flex-wrap items-center justify-between gap-3 p-4"><h2 className="text-lg font-semibold">Localização das fontes</h2><div className="flex gap-2">
      <button className="rounded border px-3 py-2 text-sm" type="button" onClick={frame} disabled={!ready || !points.length}>Enquadrar resultados</button>
      <button className="rounded border px-3 py-2 text-sm" type="button" onClick={() => void fullScreen()}>Ecrã inteiro / sair</button>
    </div></div>
    <div className="relative"><div ref={canvas} className="camera-map-canvas relative z-0 h-[430px] bg-slate-100 sm:h-[580px]" role="region" aria-label="Mapa interativo de câmaras, com zoom e marcadores" />
      {!ready && <p role="status" className="absolute inset-0 grid place-items-center bg-slate-50 p-6 text-center">{error || "A carregar mapa…"}</p>}
      {ready && !points.length && <p className="absolute left-3 right-16 top-3 rounded bg-white p-3 text-sm shadow">Não há coordenadas para estes resultados. Usa a lista abaixo.</p>}
    </div>
    <div className="flex flex-wrap gap-4 p-4 text-xs">{Object.entries(CAMERA_MAP_STATUS_LABELS).map(([status, label]) => <span key={status} className="inline-flex items-center gap-2"><span className={`camera-map-legend camera-map-marker--${status}`} />{label}</span>)}</div>
    <p className="px-4 pb-3 text-xs text-slate-600">Cor = revisão da fonte, não cor da bandeira. Contorno duplo = posição física confirmada. Marcadores agrupados mostram a quantidade de fontes; aproxima para os separar.</p>
    <p className="px-4 pb-3 font-mono text-xs text-slate-600">Cursor WGS84: {pointer || "move o cursor sobre o mapa"} · zoom até 19</p>
    {(tilesFailed || error) && ready && <p role="status" className="px-4 pb-3 text-sm text-amber-900">{error || "Algumas imagens cartográficas falharam. A lista continua disponível."}</p>}
  </section>;
}

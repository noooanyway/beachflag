"use client";

import { useEffect, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import type { BeachExplorerBeach } from "./beach-explorer";
import { beachMarkerTone, beachRegion, type MapRegion } from "@/lib/ui/beach-map";
import { formatFlagColor, formatFlagStateStatus, formatRelativeTime } from "@/lib/ui/format";

const REGIONS: Array<{ value: MapRegion; label: string; center: [number, number]; zoom: number }> = [
  { value: "continent", label: "Continente", center: [39.6, -8.1], zoom: 7 },
  { value: "azores", label: "Açores", center: [38.5, -28], zoom: 7 },
  { value: "madeira", label: "Madeira", center: [32.85, -16.7], zoom: 9 }
];

export default function BeachMap({
  beaches,
  favoriteIds,
  location
}: {
  beaches: BeachExplorerBeach[];
  favoriteIds: string[];
  location: { latitude: number; longitude: number } | null;
}) {
  const container = useRef<HTMLDivElement>(null);
  const instance = useRef<Leaflet.Map | null>(null);
  const leaflet = useRef<typeof Leaflet | null>(null);
  const clusters = useRef<Leaflet.MarkerClusterGroup | null>(null);
  const userLayer = useRef<Leaflet.LayerGroup | null>(null);
  const viewKey = useRef("");
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [tilesFailed, setTilesFailed] = useState(false);
  const [region, setRegion] = useState<MapRegion>("continent");

  useEffect(() => {
    let disposed = false;
    let observer: ResizeObserver | undefined;
    async function initialize() {
      try {
        const L = (await import("leaflet")).default;
        await import("leaflet.markercluster");
        if (disposed || !container.current) return;
        const map = L.map(container.current, {
          center: REGIONS[0].center,
          zoom: 7,
          scrollWheelZoom: false,
          zoomControl: false
        });
        instance.current = map;
        leaflet.current = L;
        L.control.zoom({
          position: "bottomright", zoomInTitle: "Aproximar", zoomOutTitle: "Afastar"
        }).addTo(map);
        L.control.scale({ imperial: false }).addTo(map);
        const tiles = L.tileLayer(
          process.env.NEXT_PUBLIC_MAP_TILE_URL ?? "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
          {
            maxZoom: 19,
            attribution: process.env.NEXT_PUBLIC_MAP_ATTRIBUTION ??
              '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          }
        ).addTo(map);
        tiles.on("tileerror", () => { if (!disposed) setTilesFailed(true); });
        clusters.current = L.markerClusterGroup({
          showCoverageOnHover: false,
          maxClusterRadius: 42,
          spiderfyOnMaxZoom: true,
          iconCreateFunction: (cluster) => L.divIcon({
            className: "beach-map-cluster",
            html: `<span>${cluster.getChildCount()}</span>`,
            iconSize: [42, 42]
          })
        }).addTo(map);
        userLayer.current = L.layerGroup().addTo(map);
        observer = new ResizeObserver(() => map.invalidateSize());
        observer.observe(container.current);
        setReady(true);
      } catch (problem) {
        console.error("Erro ao inicializar o mapa de praias", problem);
        if (!disposed) {
          observer?.disconnect();
          instance.current?.remove();
          instance.current = null;
          setError("Não foi possível carregar o mapa. Podes usar a lista de praias abaixo.");
        }
      }
    }
    void initialize();
    return () => {
      disposed = true;
      observer?.disconnect();
      instance.current?.remove();
      instance.current = null;
      clusters.current = null;
      userLayer.current = null;
    };
  }, []);

  useEffect(() => {
    const L = leaflet.current;
    const map = instance.current;
    const group = clusters.current;
    if (!ready || !L || !map || !group) return;
    group.clearLayers();
    const favorites = new Set(favoriteIds);
    for (const beach of beaches) {
      const tone = beachMarkerTone(beach.currentState);
      const name = `${favorites.has(beach.id) ? "★ " : ""}${beach.name}`;
      const content = document.createElement("div");
      content.className = "beach-map-popup";
      const heading = document.createElement("strong");
      heading.textContent = name;
      const municipality = document.createElement("p");
      municipality.textContent = beach.municipality;
      const status = document.createElement("p");
      status.textContent = tone === "unknown"
        ? "Sem dados recentes"
        : `${formatFlagColor(beach.currentState?.currentColor)} · ${formatFlagStateStatus(beach.currentState?.status)}`;
      const age = document.createElement("p");
      age.textContent = beach.currentState?.observedAt ? formatRelativeTime(beach.currentState.observedAt) : "";
      const link = document.createElement("a");
      link.href = `/beaches/${encodeURIComponent(beach.slug)}`;
      link.textContent = "Ver praia e reportar";
      content.append(heading, municipality, status, age, link);
      L.marker([beach.latitude, beach.longitude], {
        title: `${beach.name} — ${status.textContent}`,
        alt: beach.name,
        icon: L.divIcon({
          className: "beach-map-marker",
          html: `<span class="beach-map-pin beach-map-pin--${tone}">${favorites.has(beach.id) ? "★" : tone === "uncertain" ? "?" : ""}</span>`,
          iconSize: [30, 30], iconAnchor: [15, 15], popupAnchor: [0, -16]
        })
      }).bindPopup(content).addTo(group);
    }
    const key = beaches.map((beach) => beach.id).join(",");
    if (key !== viewKey.current) {
      viewKey.current = key;
      const inRegion = beaches.filter((beach) => beachRegion(beach) === region);
      const visible = inRegion.length ? inRegion : beaches;
      if (visible.length) {
        map.fitBounds(visible.map((beach) => [beach.latitude, beach.longitude] as [number, number]), {
          padding: [32, 32], maxZoom: 14, animate: false
        });
      }
    }
  }, [beaches, favoriteIds, ready, region]);

  useEffect(() => {
    const L = leaflet.current;
    const layer = userLayer.current;
    if (!ready || !L || !layer) return;
    layer.clearLayers();
    if (location) {
      L.circleMarker([location.latitude, location.longitude], {
        radius: 8, color: "#fff", weight: 3, fillColor: "#2563eb", fillOpacity: 1
      }).bindTooltip("A tua localização").addTo(layer);
    }
  }, [location, ready]);

  function showRegion(next: MapRegion) {
    const option = REGIONS.find((item) => item.value === next)!;
    setRegion(next);
    const points = beaches.filter((beach) => beachRegion(beach) === next);
    if (points.length) {
      instance.current?.fitBounds(points.map((beach) => [beach.latitude, beach.longitude] as [number, number]), {
        padding: [32, 32], maxZoom: 14
      });
    } else {
      instance.current?.setView(option.center, option.zoom);
    }
  }

  return (
    <section className="overflow-hidden rounded-xl border border-ocean-100 bg-white shadow-sm" aria-label="Mapa de praias">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h2 className="text-xl font-semibold text-ocean-900">Explorar no mapa</h2>
          <p className="mt-1 text-sm text-slate-600">{beaches.length} praias nos resultados</p>
        </div>
        <div className="flex flex-wrap gap-2" aria-label="Escolher região">
          {REGIONS.map((option) => (
            <button type="button" key={option.value} disabled={!ready} aria-pressed={region === option.value}
              onClick={() => showRegion(option.value)}
              className={`min-h-11 rounded-lg border px-3 text-sm font-semibold ${region === option.value
                ? "border-ocean-700 bg-ocean-700 text-white" : "border-slate-200 text-ocean-800"}`}>
              {option.label}
            </button>
          ))}
          {location && (
            <button type="button" disabled={!ready} onClick={() => instance.current?.setView([location.latitude, location.longitude], 12)}
              className="min-h-11 rounded-lg border border-slate-200 px-3 text-sm font-semibold text-ocean-800">
              A minha localização
            </button>
          )}
        </div>
      </div>
      <div className="relative">
        <div ref={container} className="beach-map-canvas relative z-0 h-[420px] bg-slate-100 sm:h-[540px]"
          role="region" aria-label="Mapa interativo de praias, com zoom e marcadores" />
        {!ready && <p role="status" className="absolute inset-0 grid place-items-center px-6 text-center text-sm text-slate-600">
          {error || "A carregar mapa…"}
        </p>}
        {!beaches.length && ready && <p className="absolute left-4 right-16 top-4 rounded-lg bg-white p-3 text-sm shadow">
          Sem praias para os filtros escolhidos.
        </p>}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-2 border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
        {[
          ["green", "Verde"], ["yellow", "Amarela"], ["red", "Vermelha"], ["blue", "Azul"],
          ["checkered", "Xadrez"], ["no_flag_visible", "Sem bandeira visível"],
          ["uncertain", "A confirmar / conflito"], ["unknown", "Sem dados recentes"]
        ].map(([tone, label]) => (
          <span key={tone} className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className={`beach-map-legend beach-map-pin--${tone}`} />{label}
          </span>
        ))}
      </div>
      <p className="px-4 pb-3 text-xs text-slate-500">
        Catálogo de praias{" "}
        <a className="underline" href="https://sniambgeoogc.apambiente.pt/getogc/rest/services/SNIAmb/Praias/MapServer"
          target="_blank" rel="noreferrer">APA/SNIAmb</a> e registos locais.
      </p>
      {tilesFailed && <p role="status" className="px-4 pb-3 text-sm text-amber-800">
        Algumas imagens do mapa não carregaram. Verifica a ligação ou usa a lista de praias.
      </p>}
    </section>
  );
}

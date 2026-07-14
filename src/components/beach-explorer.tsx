"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BeachSearchAndFilters } from "./beach-search-and-filters";
import { BeachSortControls } from "./beach-sort-controls";
import { ConfidenceBadge } from "./confidence-badge";
import { DistanceBadge } from "./distance-badge";
import { EmptyState } from "./empty-state";
import { FavoriteBeachButton } from "./favorite-beach-button";
import { FlagStatusBadge } from "./flag-status-badge";
import { LocationPermissionCard } from "./location-permission-card";
import {
  readFavoriteBeachIds,
  toggleFavoriteBeachId
} from "@/lib/favorites/beachFavorites";
import { formatDistance } from "@/lib/geo/distance";
import { useUserLocation } from "@/lib/geo/useUserLocation";
import {
  filterAndSortBeaches,
  getBeachDistanceMeters,
  getUniqueMunicipalities,
  type BeachSortMode
} from "@/lib/ui/beachFilters";
import {
  formatFlagColor,
  formatFlagStateStatus,
  formatRelativeTime
} from "@/lib/ui/format";
import type { PublicFlagState } from "@/lib/ui/types";

export interface BeachExplorerBeach {
  id: string;
  name: string;
  slug: string;
  municipality: string | null;
  country: string;
  latitude: number;
  longitude: number;
  currentState: PublicFlagState | null;
}

const STATUS_OPTIONS = [
  "confirmed",
  "candidate",
  "conflict",
  "low_confidence",
  "stale",
  "no_data",
  "manually_overridden"
].map((status) => ({
  value: status,
  label: formatFlagStateStatus(status)
}));

export function BeachExplorer({ beaches }: { beaches: BeachExplorerBeach[] }) {
  const { location, status, error, requestLocation, hasLocation } =
    useUserLocation();
  const [query, setQuery] = useState("");
  const [municipality, setMunicipality] = useState("all");
  const [stateStatus, setStateStatus] = useState("all");
  const [sortBy, setSortBy] = useState<BeachSortMode>("name");
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() =>
    typeof window === "undefined"
      ? []
      : readFavoriteBeachIds(window.localStorage)
  );

  const municipalities = useMemo(() => getUniqueMunicipalities(beaches), [beaches]);
  const filteredBeaches = useMemo(
    () =>
      filterAndSortBeaches(beaches, {
        query,
        municipality,
        status: stateStatus,
        sortBy,
        userLocation: location
      }),
    [beaches, location, municipality, query, sortBy, stateStatus]
  );
  const beachesWithDistance = useMemo(
    () =>
      beaches.map((beach) => ({
        ...beach,
        distanceMeters: getBeachDistanceMeters(beach, location)
      })),
    [beaches, location]
  );
  const nearbyBeaches = useMemo(
    () =>
      beachesWithDistance
        .filter((beach) => typeof beach.distanceMeters === "number")
        .sort(
          (left, right) =>
            (left.distanceMeters ?? Number.POSITIVE_INFINITY) -
            (right.distanceMeters ?? Number.POSITIVE_INFINITY)
        )
        .slice(0, 3),
    [beachesWithDistance]
  );
  const favoriteBeaches = beaches.filter((beach) => favoriteIds.includes(beach.id));

  async function handleRequestLocation() {
    const nextLocation = await requestLocation();

    if (nextLocation) {
      setSortBy("distance");
    }
  }

  function handleToggleFavorite(beachId: string) {
    setFavoriteIds(toggleFavoriteBeachId(window.localStorage, beachId));
  }

  if (beaches.length === 0) {
    return (
      <EmptyState
        description="Corre o seed de desenvolvimento para criar as praias portuguesas iniciais."
        title="Ainda não há praias"
      />
    );
  }

  return (
    <div className="grid gap-5">
      <LocationPermissionCard
        error={error}
        onRequestLocation={handleRequestLocation}
        status={status}
      />

      {favoriteBeaches.length ? (
        <BeachSection
          beaches={favoriteBeaches}
          favoriteIds={favoriteIds}
          location={location}
          onToggleFavorite={handleToggleFavorite}
          title="Favoritos"
        />
      ) : null}

      {hasLocation ? (
        <BeachSection
          beaches={nearbyBeaches}
          favoriteIds={favoriteIds}
          location={location}
          onToggleFavorite={handleToggleFavorite}
          title="Praias perto de mim"
        />
      ) : null}

      <SimplifiedBeachMap
        beaches={filteredBeaches}
        favoriteIds={favoriteIds}
        location={location}
      />

      <BeachSearchAndFilters
        municipalities={municipalities}
        municipality={municipality}
        onMunicipalityChange={setMunicipality}
        onQueryChange={setQuery}
        onStatusChange={setStateStatus}
        query={query}
        status={stateStatus}
        statuses={STATUS_OPTIONS}
      />
      <BeachSortControls
        hasLocation={hasLocation}
        onSortChange={setSortBy}
        sortBy={sortBy}
      />

      <BeachSection
        beaches={filteredBeaches}
        favoriteIds={favoriteIds}
        location={location}
        onToggleFavorite={handleToggleFavorite}
        title="Praias"
      />
    </div>
  );
}

function BeachSection({
  beaches,
  favoriteIds,
  location,
  onToggleFavorite,
  title
}: {
  beaches: BeachExplorerBeach[];
  favoriteIds: string[];
  location: { latitude: number; longitude: number } | null;
  onToggleFavorite: (beachId: string) => void;
  title: string;
}) {
  if (beaches.length === 0) {
    return (
      <EmptyState
        description="Ajusta a pesquisa, os filtros ou a localização para encontrar praias."
        title="Sem resultados"
      />
    );
  }

  return (
    <section className="grid gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-semibold text-ocean-900">{title}</h2>
        <span className="text-sm text-slate-500">{beaches.length} praias</span>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {beaches.map((beach) => (
          <BeachExplorerCard
            beach={beach}
            distanceMeters={getBeachDistanceMeters(beach, location)}
            isFavorite={favoriteIds.includes(beach.id)}
            key={beach.id}
            onToggleFavorite={() => onToggleFavorite(beach.id)}
          />
        ))}
      </div>
    </section>
  );
}

function BeachExplorerCard({
  beach,
  distanceMeters,
  isFavorite,
  onToggleFavorite
}: {
  beach: BeachExplorerBeach;
  distanceMeters: number | null;
  isFavorite: boolean;
  onToggleFavorite: () => void;
}) {
  return (
    <article className="rounded-lg border border-ocean-100 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Link
            className="text-lg font-semibold text-ocean-900 hover:text-ocean-700"
            href={`/beaches/${beach.slug}`}
          >
            {beach.name}
          </Link>
          <p className="mt-1 text-sm text-slate-600">
            {[beach.municipality, beach.country].filter(Boolean).join(", ")}
          </p>
        </div>
        <FlagStatusBadge status={beach.currentState?.status} />
      </div>

      <div className="mt-5 grid gap-3 text-sm">
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500">Bandeira atual</span>
          <span className="font-medium text-slate-900">
            {formatFlagColor(beach.currentState?.currentColor)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500">Confiança</span>
          <ConfidenceBadge
            confidenceScore={beach.currentState?.confidenceScore}
            status={beach.currentState?.status}
          />
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500">
            {formatRelativeTime(beach.currentState?.calculatedAt)}
          </span>
          <DistanceBadge meters={distanceMeters} />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          className="h-9 rounded-md bg-ocean-700 px-3 py-2 text-sm font-semibold text-white"
          href={`/beaches/${beach.slug}`}
        >
          Abrir praia
        </Link>
        <FavoriteBeachButton
          isFavorite={isFavorite}
          onToggle={onToggleFavorite}
        />
      </div>
    </article>
  );
}

function SimplifiedBeachMap({
  beaches,
  favoriteIds,
  location
}: {
  beaches: BeachExplorerBeach[];
  favoriteIds: string[];
  location: { latitude: number; longitude: number } | null;
}) {
  const bounds = beaches.length ? getBounds(beaches) : null;

  return (
    <section className="rounded-lg border border-ocean-100 bg-white p-4 shadow-sm">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-ocean-900">
            Mapa simplificado
          </h2>
          <p className="text-sm text-slate-600">
            Vista aproximada por coordenadas. O mapa visual completo fica para
            uma fase futura.
          </p>
        </div>
        {location ? (
          <span className="text-sm text-slate-500">
            Localização ativa neste dispositivo
          </span>
        ) : null}
      </div>
      <div className="relative mt-4 h-64 overflow-hidden rounded-md border border-ocean-100 bg-[linear-gradient(180deg,#e0f2fe_0%,#ecfeff_45%,#f8fafc_45%,#f8fafc_100%)]">
        <div className="absolute left-0 top-[45%] h-1 w-full bg-yellow-200" />
        {!bounds ? (
          <div className="absolute inset-0 grid place-items-center px-4 text-center text-sm text-slate-600">
            Sem praias para mostrar neste mapa simplificado.
          </div>
        ) : null}
        {bounds ? beaches.map((beach) => {
          const position = getMapPosition(beach, bounds);
          const distance = getBeachDistanceMeters(beach, location);

          return (
            <Link
              className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-ocean-700 px-2 py-1 text-xs font-semibold text-white shadow-md focus:outline-none focus:ring-2 focus:ring-ocean-500"
              href={`/beaches/${beach.slug}`}
              key={beach.id}
              style={{ left: `${position.x}%`, top: `${position.y}%` }}
              title={`${beach.name}${distance ? ` · ${formatDistance(distance)}` : ""}`}
            >
              {favoriteIds.includes(beach.id) ? "★" : "●"}
              <span className="sr-only">{beach.name}</span>
            </Link>
          );
        }) : null}
      </div>
    </section>
  );
}

function getBounds(beaches: BeachExplorerBeach[]) {
  const latitudes = beaches.map((beach) => beach.latitude);
  const longitudes = beaches.map((beach) => beach.longitude);

  return {
    minLatitude: Math.min(...latitudes),
    maxLatitude: Math.max(...latitudes),
    minLongitude: Math.min(...longitudes),
    maxLongitude: Math.max(...longitudes)
  };
}

function getMapPosition(
  beach: BeachExplorerBeach,
  bounds: ReturnType<typeof getBounds>
) {
  const latitudeRange = bounds.maxLatitude - bounds.minLatitude || 1;
  const longitudeRange = bounds.maxLongitude - bounds.minLongitude || 1;

  return {
    x: 8 + ((beach.longitude - bounds.minLongitude) / longitudeRange) * 84,
    y: 8 + ((bounds.maxLatitude - beach.latitude) / latitudeRange) * 84
  };
}

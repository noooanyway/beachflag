"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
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
import { hideExpiredFlag, useFlagStateRefresh } from "@/lib/ui/useFlagStateRefresh";

const BeachMap = dynamic(() => import("./beach-map"), {
  ssr: false,
  loading: () => <div className="grid h-[420px] place-items-center rounded-xl bg-slate-100 text-slate-600 sm:h-[540px]">A carregar mapa…</div>
});

export interface BeachExplorerBeach {
  id: string;
  name: string;
  slug: string;
  officialCode?: string | null;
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

export function BeachExplorer({ beaches: serverBeaches }: { beaches: BeachExplorerBeach[] }) {
  const nextExpiry = serverBeaches.reduce<string | null>((next, beach) => {
    const expiry = beach.currentState?.validUntil;
    return expiry && (!next || expiry < next) ? expiry : next;
  }, null);
  const now = useFlagStateRefresh(nextExpiry);
  const beaches = useMemo(() => serverBeaches.map((beach) => ({
    ...beach,
    currentState: hideExpiredFlag(beach.currentState, now)
  })), [serverBeaches, now]);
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
        description="O catálogo de praias ainda não está disponível. Tenta novamente mais tarde."
        title="Ainda não há praias"
      />
    );
  }

  return (
    <div className="grid gap-5">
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
      {(query || municipality !== "all" || stateStatus !== "all") && (
        <button type="button" className="justify-self-start text-sm font-semibold text-ocean-800 underline"
          onClick={() => { setQuery(""); setMunicipality("all"); setStateStatus("all"); }}>
          Limpar filtros
        </button>
      )}
      <BeachMap beaches={filteredBeaches} favoriteIds={favoriteIds} location={location} />
      <LocationPermissionCard error={error} onRequestLocation={handleRequestLocation} status={status} />
      {favoriteBeaches.length > 0 && (
        <BeachSection beaches={favoriteBeaches} favoriteIds={favoriteIds} location={location}
          onToggleFavorite={handleToggleFavorite} title="Favoritos" />
      )}
      {hasLocation && (
        <BeachSection beaches={nearbyBeaches} favoriteIds={favoriteIds} location={location}
          onToggleFavorite={handleToggleFavorite} title="Praias perto de mim" />
      )}
      <BeachSortControls
        hasLocation={hasLocation}
        onSortChange={setSortBy}
        sortBy={sortBy}
      />

      <BeachSection
        key={`${query}|${municipality}|${stateStatus}|${sortBy}`}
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
  const [visibleCount, setVisibleCount] = useState(24);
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
        {beaches.slice(0, visibleCount).map((beach) => (
          <BeachExplorerCard
            beach={beach}
            distanceMeters={getBeachDistanceMeters(beach, location)}
            isFavorite={favoriteIds.includes(beach.id)}
            key={beach.id}
            onToggleFavorite={() => onToggleFavorite(beach.id)}
          />
        ))}
      </div>
      {visibleCount < beaches.length && (
        <button type="button" className="min-h-12 rounded-lg border border-ocean-200 bg-white px-4 font-semibold text-ocean-800"
          onClick={() => setVisibleCount((count) => count + 24)}>
          Mostrar mais praias ({Math.min(visibleCount, beaches.length)} de {beaches.length})
        </button>
      )}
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
          {!beach.officialCode && <p className="mt-1 text-xs text-slate-500">Registo local</p>}
        </div>
        <FlagStatusBadge status={beach.currentState?.status} />
      </div>

      <div className="mt-5 grid gap-3 text-sm">
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500">Bandeira atual</span>
          <span className="font-medium text-slate-900">
            {!beach.currentState || ["stale", "no_data"].includes(beach.currentState.status)
              ? "Sem dados recentes"
              : formatFlagColor(beach.currentState?.currentColor)}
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
            {beach.currentState?.status === "stale" && beach.currentState.lastObservedColor
              ? `Última observação: ${formatFlagColor(beach.currentState.lastObservedColor)} · ${formatRelativeTime(beach.currentState.lastObservedAt)}`
              : beach.currentState?.observedAt && formatRelativeTime(beach.currentState.observedAt)}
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

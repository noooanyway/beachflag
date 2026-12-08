import {
  calculateDistanceMeters,
  type Coordinates
} from "@/lib/geo/distance";

export type BeachSortMode = "name" | "distance" | "recent";

export interface BeachFilterInput {
  query?: string;
  municipality?: string;
  status?: string;
  sortBy?: BeachSortMode;
  userLocation?: Coordinates | null;
}

export interface FilterableBeach {
  name: string;
  municipality: string | null;
  latitude: number;
  longitude: number;
  currentState: {
    status: string;
    calculatedAt: string | Date | null;
  } | null;
}

export function filterAndSortBeaches<TBeach extends FilterableBeach>(
  beaches: TBeach[],
  input: BeachFilterInput
) {
  const query = normalizeText(input.query ?? "");
  const municipality = input.municipality ?? "all";
  const status = input.status ?? "all";

  return [...beaches]
    .filter((beach) => {
      const matchesQuery =
        !query ||
        normalizeText(beach.name).includes(query) ||
        normalizeText(beach.municipality ?? "").includes(query);
      const matchesMunicipality =
        municipality === "all" || normalizeText(beach.municipality ?? "") === normalizeText(municipality);
      const beachStatus = beach.currentState?.status ?? "no_data";
      const matchesStatus = status === "all" || beachStatus === status;

      return matchesQuery && matchesMunicipality && matchesStatus;
    })
    .sort((left, right) =>
      compareBeaches(left, right, input.sortBy ?? "name", input.userLocation)
    );
}

export function getBeachDistanceMeters(
  beach: Pick<FilterableBeach, "latitude" | "longitude">,
  userLocation: Coordinates | null | undefined
) {
  if (!userLocation) {
    return null;
  }

  return calculateDistanceMeters(userLocation, {
    latitude: beach.latitude,
    longitude: beach.longitude
  });
}

export function getUniqueMunicipalities<TBeach extends FilterableBeach>(
  beaches: TBeach[]
) {
  const municipalities = new Map<string, string>();
  for (const beach of beaches) {
    if (beach.municipality && !municipalities.has(normalizeText(beach.municipality))) {
      municipalities.set(normalizeText(beach.municipality), beach.municipality);
    }
  }
  return Array.from(municipalities.values()).sort((left, right) => left.localeCompare(right, "pt-PT"));
}

function compareBeaches<TBeach extends FilterableBeach>(
  left: TBeach,
  right: TBeach,
  sortBy: BeachSortMode,
  userLocation: Coordinates | null | undefined
) {
  if (sortBy === "distance" && userLocation) {
    return (
      (getBeachDistanceMeters(left, userLocation) ?? Number.POSITIVE_INFINITY) -
      (getBeachDistanceMeters(right, userLocation) ?? Number.POSITIVE_INFINITY)
    );
  }

  if (sortBy === "recent") {
    return (
      getDateTime(right.currentState?.calculatedAt) -
      getDateTime(left.currentState?.calculatedAt)
    );
  }

  return left.name.localeCompare(right.name, "pt-PT");
}

function normalizeText(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

function getDateTime(value: Date | string | null | undefined) {
  if (!value) {
    return 0;
  }

  const date = value instanceof Date ? value : new Date(value);

  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

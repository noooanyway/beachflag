const BEACH_FAVORITES_KEY = "beachflag.favoriteBeachIds";

export function readFavoriteBeachIds(storage: Storage | undefined | null) {
  if (!storage) {
    return [];
  }

  try {
    const parsed = JSON.parse(storage.getItem(BEACH_FAVORITES_KEY) ?? "[]") as unknown;

    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter((value): value is string => typeof value === "string");
  } catch {
    return [];
  }
}

export function writeFavoriteBeachIds(
  storage: Storage | undefined | null,
  beachIds: string[]
) {
  if (!storage) {
    return;
  }

  storage.setItem(BEACH_FAVORITES_KEY, JSON.stringify(uniqueBeachIds(beachIds)));
}

export function toggleFavoriteBeachId(
  storage: Storage | undefined | null,
  beachId: string
) {
  const currentIds = readFavoriteBeachIds(storage);
  const nextIds = currentIds.includes(beachId)
    ? currentIds.filter((id) => id !== beachId)
    : [...currentIds, beachId];

  writeFavoriteBeachIds(storage, nextIds);

  return nextIds;
}

export function isFavoriteBeachId(
  storage: Storage | undefined | null,
  beachId: string
) {
  return readFavoriteBeachIds(storage).includes(beachId);
}

function uniqueBeachIds(beachIds: string[]) {
  return Array.from(new Set(beachIds.filter(Boolean)));
}

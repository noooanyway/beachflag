import type { PublicFlagState } from "./types";

export type MapRegion = "continent" | "azores" | "madeira";

export function beachRegion(beach: { latitude: number; longitude: number }): MapRegion {
  if (beach.longitude < -20) return "azores";
  if (beach.latitude < 35) return "madeira";
  return "continent";
}

export function beachMarkerTone(state: PublicFlagState | null) {
  if (!state || state.status === "no_data" || state.status === "stale") return "unknown";
  if (state.status === "conflict" || state.status === "candidate") return "uncertain";
  return ["green", "yellow", "red", "checkered", "blue", "no_flag_visible"].includes(state.currentColor)
    ? state.currentColor
    : "unknown";
}

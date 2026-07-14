import {
  calculateDistanceMeters,
  type Coordinates
} from "@/lib/geo/distance";

export interface UserLocation extends Coordinates {
  accuracy?: number | null;
}

export function buildReportLocationPayload(
  userLocation: UserLocation | null | undefined,
  beach: Coordinates
) {
  if (!userLocation) {
    return undefined;
  }

  return {
    latitude: userLocation.latitude,
    longitude: userLocation.longitude,
    accuracy: userLocation.accuracy ?? undefined,
    distanceMeters: calculateDistanceMeters(userLocation, beach)
  };
}

export interface Coordinates {
  latitude: number;
  longitude: number;
}

const EARTH_RADIUS_METERS = 6_371_000;

export function calculateDistanceMeters(from: Coordinates, to: Coordinates) {
  const fromLatitude = toRadians(from.latitude);
  const toLatitude = toRadians(to.latitude);
  const latitudeDelta = toRadians(to.latitude - from.latitude);
  const longitudeDelta = toRadians(to.longitude - from.longitude);

  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(fromLatitude) *
      Math.cos(toLatitude) *
      Math.sin(longitudeDelta / 2) ** 2;
  const centralAngle = 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));

  return Math.round(EARTH_RADIUS_METERS * centralAngle);
}

export function formatDistance(meters: number | null | undefined) {
  if (typeof meters !== "number" || !Number.isFinite(meters)) {
    return "Distância indisponível";
  }

  if (meters < 1_000) {
    return `${Math.max(0, Math.round(meters))} m`;
  }

  return `${(meters / 1_000).toFixed(1)} km`;
}

function toRadians(value: number) {
  return (value * Math.PI) / 180;
}

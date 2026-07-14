"use client";

import { useCallback, useState } from "react";
import type { UserLocation } from "./report-location";

type LocationStatus = "idle" | "requesting" | "available" | "denied" | "error" | "unsupported";

export function useUserLocation() {
  const [location, setLocation] = useState<UserLocation | null>(null);
  const [status, setStatus] = useState<LocationStatus>("idle");
  const [error, setError] = useState<string | null>(null);

  const requestLocation = useCallback(async () => {
    setError(null);

    if (!("geolocation" in navigator)) {
      setStatus("unsupported");
      setError("A geolocalização não está disponível neste browser.");
      return null;
    }

    setStatus("requesting");

    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          maximumAge: 60_000,
          timeout: 8_000
        });
      });
      const nextLocation = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy
      };

      setLocation(nextLocation);
      setStatus("available");
      return nextLocation;
    } catch (locationError) {
      const geolocationError = locationError as GeolocationPositionError;

      if (geolocationError.code === geolocationError.PERMISSION_DENIED) {
        setStatus("denied");
        setError("Permissão de localização negada.");
      } else {
        setStatus("error");
        setError("Não foi possível obter a localização.");
      }

      return null;
    }
  }, []);

  return {
    location,
    status,
    error,
    requestLocation,
    hasLocation: status === "available" && Boolean(location)
  };
}

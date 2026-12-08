"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FLAG_FRESHNESS_MINUTES } from "@/domain/flags/state";
import type { PublicFlagState } from "./types";

export function useFlagStateRefresh(validUntil?: string | null) {
  const router = useRouter();
  const [now, setNow] = useState(0);

  useEffect(() => {
    function refreshIfExpired() {
      const currentTime = Date.now();
      setNow(currentTime);
      if (validUntil && Date.parse(validUntil) <= currentTime) {
        router.refresh();
      }
    }

    const nextRefresh = validUntil ? Date.parse(validUntil) - Date.now() : Infinity;
    const timer = window.setTimeout(refreshIfExpired, Math.max(0, Math.min(nextRefresh, 30_000)) + 100);
    const clock = window.setInterval(refreshIfExpired, 30_000);
    const refresh = () => {
      if (document.visibilityState === "visible" && navigator.onLine) router.refresh();
    };
    const updates = window.setInterval(refresh, 60_000);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(clock);
      window.clearInterval(updates);
      window.removeEventListener("focus", refresh);
    };
  }, [router, validUntil]);

  return now;
}

export function hideExpiredFlag(state: PublicFlagState | null, now: number): PublicFlagState | null {
  if (!state || state.status === "stale" || state.status === "no_data") {
    return state;
  }

  const expires = state.status === "manually_overridden"
    ? state.validUntil && Date.parse(state.validUntil)
    : state.observedAt && Date.parse(state.observedAt) + FLAG_FRESHNESS_MINUTES * 60_000 + 1;
  if (!expires || now < expires) {
    return state;
  }
  return { ...state, currentColor: "unknown", status: "stale", confidenceStatus: "stale", confidenceScore: 0 };
}

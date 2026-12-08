"use client";

import { useState } from "react";
import { CurrentFlagCard } from "./current-flag-card";
import { DistanceBadge } from "./distance-badge";
import { LocationErrorMessage } from "./location-error-message";
import { ReportFlagForm } from "./report-flag-form";
import { ReportHistory } from "./report-history";
import { calculateDistanceMeters } from "@/lib/geo/distance";
import { useUserLocation } from "@/lib/geo/useUserLocation";
import type { PublicFlagState, PublicReport } from "@/lib/ui/types";
import { hideExpiredFlag, useFlagStateRefresh } from "@/lib/ui/useFlagStateRefresh";

interface BeachDetailClientProps {
  beachId: string;
  beach: {
    id: string;
    name: string;
    latitude: number;
    longitude: number;
  };
  initialState: PublicFlagState | null;
  initialReports: PublicReport[];
}

export function BeachDetailClient({
  beach,
  beachId,
  initialState,
  initialReports
}: BeachDetailClientProps) {
  const [submission, setSubmission] = useState<{
    baseState: PublicFlagState | null;
    state: PublicFlagState;
    reports: PublicReport[];
  }>();
  const local = submission?.baseState === initialState ? submission : undefined;
  const latestState = local?.state ?? initialState;
  const now = useFlagStateRefresh(latestState?.validUntil);
  const state = hideExpiredFlag(latestState, now);
  const reports = local?.reports ?? initialReports;
  const { location, status, error, requestLocation } = useUserLocation();
  const distanceMeters = location
    ? calculateDistanceMeters(location, {
        latitude: beach.latitude,
        longitude: beach.longitude
      })
    : null;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:grid-rows-[auto_auto_1fr]">
      <CurrentFlagCard state={state} />
      <div className="lg:col-start-2 lg:row-span-3 lg:row-start-1">
        <ReportFlagForm
          beachLocation={{ latitude: beach.latitude, longitude: beach.longitude }}
          beachId={beachId}
          currentColor={state?.status === "conflict" ? undefined : state?.currentColor}
          userLocation={location}
          onReportCreated={(result) => {
            setSubmission({
              baseState: initialState,
              state: result.state,
              reports: [result.report, ...reports.filter((report) => report.id !== result.report.id)]
            });
          }}
        />
      </div>
      <section className="rounded-lg border border-ocean-100 bg-white p-5 shadow-sm lg:col-start-1">
        <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
          <div>
            <h2 className="text-lg font-semibold text-ocean-900">
              Distância à praia
            </h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">
              A tua localização é usada apenas neste dispositivo para calcular
              distância. Só é enviada se submeteres um report.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <DistanceBadge meters={distanceMeters} />
            <button
              className="h-11 rounded-md border border-ocean-200 px-4 text-sm font-semibold text-ocean-800 disabled:text-slate-400"
              disabled={status === "requesting"}
              onClick={requestLocation}
              type="button"
            >
              {status === "requesting"
                ? "A obter localização..."
                : "Usar a minha localização"}
            </button>
          </div>
        </div>
        <div className="mt-3">
          <LocationErrorMessage message={error} />
        </div>
      </section>
      <div className="lg:col-start-1"><ReportHistory reports={reports} /></div>
    </div>
  );
}

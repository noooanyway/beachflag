"use client";

import { LocationErrorMessage } from "./location-error-message";

interface LocationPermissionCardProps {
  status: string;
  error: string | null;
  onRequestLocation: () => void;
}

export function LocationPermissionCard({
  status,
  error,
  onRequestLocation
}: LocationPermissionCardProps) {
  return (
    <section className="rounded-lg border border-ocean-100 bg-white p-4 shadow-sm">
      <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
        <div>
          <h2 className="text-base font-semibold text-ocean-900">
            Praias perto de mim
          </h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            A localização é usada para mostrar praias próximas e aumentar a
            confiança de reports, quando autorizado.
          </p>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            A tua localização é usada apenas neste dispositivo para calcular
            distância. Só é enviada se submeteres um report.
          </p>
        </div>
        <button
          className="h-11 rounded-md bg-ocean-700 px-4 text-sm font-semibold text-white transition hover:bg-ocean-900 disabled:bg-slate-300"
          disabled={status === "requesting"}
          onClick={onRequestLocation}
          type="button"
        >
          {status === "requesting" ? "A obter localização..." : "Usar a minha localização"}
        </button>
      </div>
      <div className="mt-3">
        <LocationErrorMessage message={error} />
      </div>
    </section>
  );
}

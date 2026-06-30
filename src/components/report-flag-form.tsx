"use client";

import { useState, type FormEvent } from "react";
import { getOrCreateAnonymousUserKey } from "@/lib/ui/anonymous-user";
import { formatFlagColor } from "@/lib/ui/format";
import type { PublicFlagState, PublicReport } from "@/lib/ui/types";

const flagColorOptions = [
  "green",
  "yellow",
  "red",
  "checkered",
  "blue",
  "no_flag_visible"
];

interface ReportFlagFormProps {
  beachId: string;
  currentColor?: string | null;
  onReportCreated: (result: {
    state: PublicFlagState;
    report: PublicReport;
  }) => void;
}

export function ReportFlagForm({
  beachId,
  currentColor,
  onReportCreated
}: ReportFlagFormProps) {
  const [color, setColor] = useState(
    currentColor && flagColorOptions.includes(currentColor)
      ? currentColor
      : "green"
  );
  const [note, setNote] = useState("");
  const [anonymousUserKey, setAnonymousUserKey] = useState(() =>
    typeof window === "undefined"
      ? ""
      : getOrCreateAnonymousUserKey(window.localStorage)
  );
  const [photo, setPhoto] = useState<File | null>(null);
  const [isNearBeach, setIsNearBeach] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setIsSubmitting(true);

    try {
      const userKey =
        anonymousUserKey.trim() ||
        getOrCreateAnonymousUserKey(window.localStorage);
      setAnonymousUserKey(userKey);
      const location = await resolveOptionalLocation(Boolean(photo) || isNearBeach);
      const response = photo
        ? await submitMultipartReport({
            beachId,
            color,
            anonymousUserKey: userKey,
            note,
            photo,
            location
          })
        : await submitJsonReport({
            beachId,
            color,
            anonymousUserKey: userKey,
            note,
            location: isNearBeach ? location ?? { distanceMeters: 250 } : undefined
          });
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(getFriendlyError(payload));
      }

      onReportCreated(payload);
      setMessage(
        payload.report?.photoEvidence
          ? "Observação e foto submetidas com sucesso. A evidência ficou associada ao report."
          : "Observação submetida com sucesso. O estado foi atualizado."
      );
      setNote("");
      setPhoto(null);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Não foi possível submeter a observação."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="rounded-lg border border-ocean-100 bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold text-ocean-900">
          Confirmar bandeira
        </h2>
        <p className="text-sm text-slate-600">Reportar mudança</p>
      </div>

      <form className="mt-5 grid gap-4" onSubmit={handleSubmit}>
        <label className="grid gap-2 text-sm font-medium text-slate-800">
          Cor da bandeira
          <select
            className="h-11 rounded-md border border-slate-300 bg-white px-3 text-slate-900 outline-none focus:border-ocean-500 focus:ring-2 focus:ring-ocean-100"
            onChange={(event) => setColor(event.target.value)}
            value={color}
          >
            {flagColorOptions.map((option) => (
              <option key={option} value={option}>
                {formatFlagColor(option)}
              </option>
            ))}
          </select>
        </label>

        <label className="grid gap-2 text-sm font-medium text-slate-800">
          Nota curta
          <textarea
            className="min-h-24 rounded-md border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-ocean-500 focus:ring-2 focus:ring-ocean-100"
            maxLength={240}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Opcional"
            value={note}
          />
        </label>

        <label className="grid gap-2 text-sm font-medium text-slate-800">
          Foto da bandeira
          <input
            accept="image/jpeg,image/png,image/webp,image/*"
            capture="environment"
            className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 file:mr-3 file:rounded-md file:border-0 file:bg-ocean-50 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-ocean-800"
            onChange={(event) => setPhoto(event.target.files?.[0] ?? null)}
            type="file"
          />
          <span className="text-xs font-normal text-slate-500">
            Uma foto recente pode aumentar a confiança da observação.
          </span>
        </label>

        <label className="grid gap-2 text-sm font-medium text-slate-800">
          Chave anónima
          <input
            className="h-11 rounded-md border border-slate-300 px-3 text-slate-900 outline-none focus:border-ocean-500 focus:ring-2 focus:ring-ocean-100"
            onChange={(event) => setAnonymousUserKey(event.target.value)}
            suppressHydrationWarning
            value={anonymousUserKey}
          />
        </label>

        <label className="flex items-start gap-3 text-sm text-slate-700">
          <input
            checked={isNearBeach}
            className="mt-1 h-4 w-4 rounded border-slate-300 text-ocean-700 focus:ring-ocean-500"
            onChange={(event) => setIsNearBeach(event.target.checked)}
            type="checkbox"
          />
          <span>Estou na praia ou perto dela</span>
        </label>

        {message ? (
          <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            {message}
          </p>
        ) : null}

        {error ? (
          <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
          </p>
        ) : null}

        <button
          className="h-11 rounded-md bg-ocean-700 px-4 text-sm font-semibold text-white transition hover:bg-ocean-900 disabled:cursor-not-allowed disabled:bg-slate-300"
          disabled={isSubmitting}
          type="submit"
        >
          {isSubmitting ? "A submeter..." : "Submeter observação"}
        </button>
      </form>
    </section>
  );
}

function getFriendlyError(payload: { error?: string; details?: { code?: string } }) {
  if (payload.details?.code === "duplicate_report") {
    return "Já registaste esta observação recentemente. Tenta novamente mais tarde ou reporta apenas se a bandeira mudou.";
  }

  return payload.error ?? "Não foi possível submeter a observação.";
}

async function submitJsonReport(input: {
  beachId: string;
  color: string;
  anonymousUserKey: string;
  note: string;
  location?: unknown;
}) {
  return fetch(`/api/beaches/${input.beachId}/reports`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      color: input.color,
      sourceType: "normal_user",
      anonymousUserKey: input.anonymousUserKey,
      confidence: 1,
      evidence: "none",
      location: input.location,
      metadata: input.note.trim() ? { note: input.note.trim() } : undefined
    })
  });
}

async function submitMultipartReport(input: {
  beachId: string;
  color: string;
  anonymousUserKey: string;
  note: string;
  photo: File;
  location?: {
    latitude?: number;
    longitude?: number;
    distanceMeters?: number;
    accuracy?: number;
  } | null;
}) {
  const formData = new FormData();

  formData.set("color", input.color);
  formData.set("sourceType", "normal_user");
  formData.set("anonymousUserKey", input.anonymousUserKey);
  formData.set("confidence", "1");
  formData.set("evidence", "photo");
  formData.set("photo", input.photo);
  formData.set("fileLastModifiedAt", new Date(input.photo.lastModified).toISOString());
  formData.set("capturedAtClient", new Date().toISOString());

  if (input.note.trim()) {
    formData.set("metadata", JSON.stringify({ note: input.note.trim() }));
  }

  if (input.location) {
    formData.set(
      "location",
      JSON.stringify({
        latitude: input.location.latitude,
        longitude: input.location.longitude,
        distanceMeters: input.location.distanceMeters
      })
    );

    if (typeof input.location.latitude === "number") {
      formData.set("userLatitude", String(input.location.latitude));
    }

    if (typeof input.location.longitude === "number") {
      formData.set("userLongitude", String(input.location.longitude));
    }

    if (typeof input.location.accuracy === "number") {
      formData.set("locationAccuracyMeters", String(input.location.accuracy));
    }
  }

  return fetch(`/api/beaches/${input.beachId}/reports`, {
    method: "POST",
    body: formData
  });
}

async function resolveOptionalLocation(shouldAsk: boolean) {
  if (!shouldAsk || !navigator.geolocation) {
    return undefined;
  }

  try {
    const position = await new Promise<GeolocationPosition>((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: false,
        maximumAge: 60_000,
        timeout: 5_000
      });
    });

    return {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      accuracy: position.coords.accuracy
    };
  } catch {
    return undefined;
  }
}

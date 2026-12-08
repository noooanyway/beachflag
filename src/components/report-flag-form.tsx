"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { MobileQuickReportActions } from "./mobile-quick-report-actions";
import {
  buildReportLocationPayload,
  type UserLocation
} from "@/lib/geo/report-location";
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
  beachLocation: {
    latitude: number;
    longitude: number;
  };
  currentColor?: string | null;
  userLocation?: UserLocation | null;
  onReportCreated: (result: {
    state: PublicFlagState;
    report: PublicReport;
  }) => void;
}

export function ReportFlagForm({
  beachId,
  beachLocation,
  currentColor,
  userLocation,
  onReportCreated
}: ReportFlagFormProps) {
  const router = useRouter();
  const [color, setColor] = useState("");
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const sending = useRef(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const reportLocation = buildReportLocationPayload(userLocation, beachLocation);
  const canConfirmCurrentColor = Boolean(
    currentColor && flagColorOptions.includes(currentColor)
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!color) return;
    await submitReport({ selectedColor: color, includePhoto: true });
  }

  async function submitReport({
    selectedColor,
    includePhoto
  }: {
    selectedColor: string;
    includePhoto: boolean;
  }) {
    if (sending.current) return;
    if (!navigator.onLine) {
      setMessage(null);
      setError("Sem ligação à Internet. A tua seleção foi mantida. Tenta novamente quando tiveres rede.");
      return;
    }
    sending.current = true;
    setError(null);
    setMessage(null);
    setIsSubmitting(true);

    try {
      const userKey = getOrCreateAnonymousUserKey(window.localStorage);
      const selectedPhoto = includePhoto ? photo : null;
      const signal = AbortSignal.timeout(selectedPhoto ? 60_000 : 20_000);
      const response = selectedPhoto
        ? await submitMultipartReport({
            beachId,
            color: selectedColor,
            anonymousUserKey: userKey,
            note,
            photo: selectedPhoto,
            location: reportLocation,
            signal
          })
        : await submitJsonReport({
            beachId,
            color: selectedColor,
            anonymousUserKey: userKey,
            note: includePhoto ? note : "",
            location: reportLocation,
            signal
          });
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(getFriendlyError(payload));
      }

      onReportCreated(payload);
      setMessage(
        payload.report?.photoEvidence
          ? "Observação e foto registadas."
          : "Observação registada."
      );
      if (includePhoto) {
        setColor("");
        setNote("");
        setPhoto(null);
        if (photoInput.current) photoInput.current.value = "";
      }
    } catch (submitError) {
      const uncertain = submitError instanceof TypeError ||
        (submitError instanceof DOMException && submitError.name === "TimeoutError");
      if (uncertain) {
        router.refresh();
        setError("Não conseguimos confirmar o envio. A seleção foi mantida. Verifica o histórico antes de tentar novamente.");
      } else {
        setError(submitError instanceof Error
          ? submitError.message
          : "Não foi possível submeter a observação.");
      }
    } finally {
      sending.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <section
      className="rounded-lg border border-ocean-100 bg-white p-5 shadow-sm"
    >
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold text-ocean-900">
          Registar observação
        </h2>
      </div>

      <div className="mt-4">
        <MobileQuickReportActions
          canConfirmCurrentColor={canConfirmCurrentColor}
          isSubmitting={isSubmitting}
          confirmationLabel={canConfirmCurrentColor
            ? `Confirmar bandeira (${formatFlagColor(currentColor)})`
            : "Confirmar bandeira"}
          onConfirmCurrentColor={() => {
            if (currentColor) {
              void submitReport({
                selectedColor: currentColor,
                includePhoto: false
              });
            }
          }}
        />
      </div>

      <div className="mt-2" aria-live="polite">
        {isSubmitting && <p className="text-sm text-slate-600">A enviar observação…</p>}
        {message && <p className="text-sm text-emerald-800">{message}</p>}
        {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      </div>
      <form className="mt-5 grid scroll-mt-4 gap-4" id="reportar-mudanca" onSubmit={handleSubmit}>
        <fieldset className="grid gap-3">
          <legend className="text-sm font-medium text-slate-800">
            Que bandeira estás a ver?
          </legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {flagColorOptions.map((option) => (
              <button
                className={`min-h-12 rounded-md border px-3 text-sm font-semibold transition ${
                  color === option
                    ? "border-ocean-700 bg-ocean-700 text-white"
                    : "border-slate-300 bg-white text-slate-800 hover:border-ocean-300"
                }`}
                key={option}
                aria-pressed={color === option}
                disabled={isSubmitting}
                onClick={() => setColor(option)}
                type="button"
              >
                {formatFlagColor(option)}
              </button>
            ))}
          </div>
        </fieldset>

        <button
          className="h-12 rounded-md bg-ocean-700 px-4 text-sm font-semibold text-white transition hover:bg-ocean-900 disabled:bg-slate-300"
          disabled={isSubmitting || !color}
          type="submit"
        >
          {isSubmitting ? "A enviar…" : "Enviar observação"}
        </button>
        <details className="grid text-sm text-slate-700">
          <summary className="cursor-pointer font-medium">Adicionar foto ou nota</summary>
          <div className="mt-3 grid gap-3">
            <label className="grid gap-2 text-sm font-medium text-slate-800">
              Nota curta
              <textarea
                className="min-h-24 rounded-md border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-ocean-500 focus:ring-2 focus:ring-ocean-100"
                maxLength={240}
                disabled={isSubmitting}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Opcional"
                value={note}
              />
            </label>

            <label className="grid gap-2 text-sm font-medium text-slate-800">
              Foto da bandeira
              <span className="text-xs font-normal text-slate-500">A fotografia fica privada para revisão pela moderação. Evita fotografar pessoas identificáveis.</span>
              <input
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                className="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 file:mr-3 file:rounded-md file:border-0 file:bg-ocean-50 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-ocean-800"
                id="foto-bandeira"
                ref={photoInput}
                disabled={isSubmitting}
                onChange={(event) => setPhoto(event.target.files?.[0] ?? null)}
                type="file"
              />
              <span className="text-xs font-normal text-slate-500">
                Uma foto recente pode aumentar a confiança da observação.
              </span>
            </label>

          {photo && <button type="button" disabled={isSubmitting} className="justify-self-start underline"
            onClick={() => {
              setPhoto(null);
              if (photoInput.current) photoInput.current.value = "";
            }}>Retirar foto</button>}
          </div>
        </details>
        <p className="text-xs text-slate-600">
          {reportLocation ? "A tua localização será enviada com esta observação." : "Podes enviar a observação sem partilhar a localização."}
        </p>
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
  signal: AbortSignal;
  location?: unknown;
}) {
  return fetch(`/api/beaches/${input.beachId}/reports`, {
    method: "POST",
    signal: input.signal,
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
  signal: AbortSignal;
  location?:
    | {
        latitude?: number;
        longitude?: number;
        distanceMeters?: number;
        accuracy?: number;
      }
    | null;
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
    signal: input.signal,
    body: formData
  });
}

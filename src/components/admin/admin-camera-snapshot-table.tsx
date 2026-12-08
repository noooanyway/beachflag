"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { formatFlagColor, formatRelativeTime } from "@/lib/ui/format";

interface AdminCameraSnapshot {
  id: string;
  imageUrl: string;
  sourceType: string;
  capturedAt: Date | string;
  fileSizeBytes: number | null;
  mimeType: string | null;
  imageHash: string;
  duplicateDetected: boolean;
  usabilityStatus: string;
  observedFlagColor: string | null;
  notes: string | null;
}

const SOURCE_LABELS: Record<string, string> = {
  url_fetch: "URL",
  manual_upload: "Upload manual"
};

const USABILITY_LABELS: Record<string, string> = {
  pending: "Pendente",
  usable: "Útil",
  unusable: "Inútil"
};

const FLAG_OPTIONS = [
  { value: "", label: "Sem cor observada" },
  { value: "green", label: "Verde" },
  { value: "yellow", label: "Amarela" },
  { value: "red", label: "Vermelha" },
  { value: "checkered", label: "Xadrez" },
  { value: "blue", label: "Azul" },
  { value: "no_flag_visible", label: "Sem bandeira visível" },
  { value: "unknown", label: "Desconhecida" }
];

export function AdminCameraSnapshotTable({
  snapshots
}: {
  snapshots: AdminCameraSnapshot[];
}) {
  return (
    <section className="grid gap-4">
      <h2 className="text-lg font-semibold text-ocean-900">
        Histórico de snapshots
      </h2>
      {snapshots.length ? (
        <div className="grid gap-4">
          {snapshots.map((snapshot) => (
            <SnapshotRow key={snapshot.id} snapshot={snapshot} />
          ))}
        </div>
      ) : (
        <div className="rounded-lg border border-ocean-100 bg-white p-5 text-sm text-slate-600 shadow-sm">
          Ainda não existem snapshots para esta câmara.
        </div>
      )}
    </section>
  );
}

function SnapshotRow({ snapshot }: { snapshot: AdminCameraSnapshot }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);

    try {
      const response = await fetch(
        `/api/admin/camera-snapshots/${snapshot.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            usabilityStatus: formData.get("usabilityStatus"),
            observedFlagColor: formData.get("observedFlagColor") || null,
            notes: formData.get("notes") || null
          })
        }
      );

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(payload?.error ?? "Não foi possível atualizar snapshot.");
      }

      setMessage("Snapshot atualizado.");
      router.refresh();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Erro ao atualizar snapshot."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <article className="grid gap-4 rounded-lg border border-ocean-100 bg-white p-4 shadow-sm lg:grid-cols-[220px_1fr]">
      {snapshot.imageUrl ? <a href={snapshot.imageUrl} rel="noreferrer" target="_blank">
        <Image
          alt="Snapshot da câmara"
          className="h-40 w-full rounded-md border border-slate-200 object-cover"
          height={160}
          src={snapshot.imageUrl}
          unoptimized
          width={220}
        />
      </a> : <p className="text-sm text-slate-500">Imagem indisponível</p>}
      <div className="grid gap-3">
        <div className="grid gap-1 text-sm text-slate-700">
          <p>
            <span className="font-medium text-slate-900">Origem:</span>{" "}
            {SOURCE_LABELS[snapshot.sourceType] ?? snapshot.sourceType}
          </p>
          <p>
            <span className="font-medium text-slate-900">Capturado:</span>{" "}
            {formatRelativeTime(snapshot.capturedAt)}
          </p>
          <p>
            <span className="font-medium text-slate-900">Status:</span>{" "}
            {USABILITY_LABELS[snapshot.usabilityStatus] ?? snapshot.usabilityStatus}
            {snapshot.duplicateDetected ? " · duplicado" : ""}
          </p>
          <p>
            <span className="font-medium text-slate-900">Cor observada:</span>{" "}
            {snapshot.observedFlagColor
              ? formatFlagColor(snapshot.observedFlagColor)
              : "Sem cor observada"}
          </p>
          <p className="break-all">
            <span className="font-medium text-slate-900">Hash:</span>{" "}
            {snapshot.imageHash}
          </p>
          <p>
            <span className="font-medium text-slate-900">Ficheiro:</span>{" "}
            {snapshot.mimeType ?? "N/D"} ·{" "}
            {snapshot.fileSizeBytes
              ? `${Math.round(snapshot.fileSizeBytes / 1024)} KB`
              : "N/D"}
          </p>
        </div>
        <form className="grid gap-3 sm:grid-cols-3" onSubmit={handleSubmit}>
          <label className="grid gap-2 text-sm font-medium text-slate-800">
            Utilidade
            <select
              className="h-10 rounded-md border border-slate-300 px-3"
              defaultValue={snapshot.usabilityStatus}
              name="usabilityStatus"
            >
              <option value="pending">Pendente</option>
              <option value="usable">Útil</option>
              <option value="unusable">Inútil</option>
            </select>
          </label>
          <label className="grid gap-2 text-sm font-medium text-slate-800">
            Cor observada
            <select
              className="h-10 rounded-md border border-slate-300 px-3"
              defaultValue={snapshot.observedFlagColor ?? ""}
              name="observedFlagColor"
            >
              {FLAG_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-2 text-sm font-medium text-slate-800">
            Notas
            <input
              className="h-10 rounded-md border border-slate-300 px-3"
              defaultValue={snapshot.notes ?? ""}
              name="notes"
            />
          </label>
          <div className="sm:col-span-3">
            <button
              className="h-10 rounded-md bg-ocean-700 px-4 text-sm font-semibold text-white disabled:bg-slate-300"
              disabled={isSubmitting}
              type="submit"
            >
              {isSubmitting ? "A guardar..." : "Guardar snapshot"}
            </button>
          </div>
        </form>
        {message ? <p className="text-sm text-emerald-700">{message}</p> : null}
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
      </div>
    </article>
  );
}

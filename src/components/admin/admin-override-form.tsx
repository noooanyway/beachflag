"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { formatFlagColor } from "@/lib/ui/format";

const colors = [
  "green",
  "yellow",
  "red",
  "checkered",
  "blue",
  "no_flag_visible",
  "unknown"
];

interface AdminOverrideFormProps {
  beachId: string;
  activeOverride: {
    color: string;
    reason: string;
    endsAt: string;
  } | null;
}

export function AdminOverrideForm({
  beachId,
  activeOverride
}: AdminOverrideFormProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function applyOverride(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    const formData = new FormData(event.currentTarget);

    try {
      const response = await fetch(`/api/admin/beaches/${beachId}/override`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          color: formData.get("color"),
          reason: formData.get("reason"),
          durationMinutes: Number(formData.get("durationMinutes"))
        })
      });

      if (!response.ok) {
        throw new Error("Não foi possível aplicar a correção.");
      }

      router.refresh();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Erro ao aplicar a correção."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function removeOverride() {
    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch(`/api/admin/beaches/${beachId}/override`, {
        method: "DELETE"
      });

      if (!response.ok) {
        throw new Error("Não foi possível remover a correção.");
      }

      router.refresh();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Erro ao remover a correção."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="rounded-lg border border-ocean-100 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-ocean-900">Correção temporária</h2>
      {activeOverride ? (
        <div className="mt-3 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
          {formatFlagColor(activeOverride.color)} até{" "}
          {new Date(activeOverride.endsAt).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon" })}.
          {" "}{activeOverride.reason}
        </div>
      ) : null}

      <form className="mt-4 grid gap-4" onSubmit={applyOverride}>
        <label className="grid gap-2 text-sm font-medium text-slate-800">
          Cor
          <select
            className="h-10 rounded-md border border-slate-300 px-3"
            defaultValue={activeOverride?.color ?? "unknown"}
            name="color"
          >
            {colors.map((color) => (
              <option key={color} value={color}>
                {formatFlagColor(color)}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-2 text-sm font-medium text-slate-800">
          Motivo
          <textarea
            className="min-h-20 rounded-md border border-slate-300 px-3 py-2"
            name="reason"
            placeholder="Obrigatório"
            minLength={3}
            maxLength={300}
            required
          />
        </label>
        <label className="grid gap-2 text-sm font-medium text-slate-800">
          Duração em minutos
          <input className="h-10 rounded-md border border-slate-300 px-3"
            name="durationMinutes" type="number" min={5} max={120} defaultValue={60} required />
        </label>
        {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
        <div className="flex flex-wrap gap-2">
          <button
            className="h-10 rounded-md bg-ocean-700 px-4 text-sm font-semibold text-white disabled:bg-slate-300"
            disabled={isSubmitting}
            type="submit"
          >
            Aplicar correção
          </button>
          <button
            className="h-10 rounded-md border border-slate-300 px-4 text-sm font-semibold text-slate-700 disabled:text-slate-300"
            disabled={isSubmitting || !activeOverride}
            onClick={removeOverride}
            type="button"
          >
            Remover correção
          </button>
        </div>
      </form>
    </section>
  );
}

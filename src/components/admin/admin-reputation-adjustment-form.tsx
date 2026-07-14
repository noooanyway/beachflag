"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function AdminReputationAdjustmentForm({ userId }: { userId: string }) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    setError(null);
    setIsSubmitting(true);

    const form = event.currentTarget;
    const formData = new FormData(form);

    try {
      const response = await fetch(
        `/api/admin/users/${userId}/reputation-adjustment`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            points: Number(formData.get("points")),
            reason: formData.get("reason")
          })
        }
      );

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(payload?.error ?? "Não foi possível ajustar reputação.");
      }

      setMessage("Ajuste de reputação registado.");
      form.reset();
      router.refresh();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Erro ao ajustar reputação."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form
      className="grid gap-3 rounded-lg border border-ocean-100 bg-white p-5 shadow-sm"
      onSubmit={handleSubmit}
    >
      <div>
        <h2 className="text-lg font-semibold text-ocean-900">
          Ajuste manual de reputação
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Apenas administradores podem aplicar ajustes manuais. O motivo fica
          registado em auditoria.
        </p>
      </div>
      <div className="grid gap-3 md:grid-cols-[10rem_1fr_auto]">
        <label className="grid gap-2 text-sm font-medium text-slate-800">
          Pontos
          <input
            className="h-10 rounded-md border border-slate-300 px-3"
            max={50}
            min={-50}
            name="points"
            required
            step={1}
            type="number"
          />
        </label>
        <label className="grid gap-2 text-sm font-medium text-slate-800">
          Motivo
          <input
            className="h-10 rounded-md border border-slate-300 px-3"
            maxLength={500}
            minLength={3}
            name="reason"
            placeholder="Ex.: abuso confirmado ou contributo validado pela equipa"
            required
          />
        </label>
        <div className="flex items-end">
          <button
            className="h-10 rounded-md bg-ocean-700 px-4 text-sm font-semibold text-white disabled:bg-slate-300"
            disabled={isSubmitting}
            type="submit"
          >
            Registar ajuste
          </button>
        </div>
      </div>
      {message ? <p className="text-sm text-emerald-700">{message}</p> : null}
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
    </form>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function AdminBeachActions({ beachId }: { beachId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function recalculate() {
    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch(`/api/admin/beaches/${beachId}/recalculate`, {
        method: "POST"
      });

      if (!response.ok) {
        throw new Error("Não foi possível recalcular o estado.");
      }

      router.refresh();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Erro ao recalcular."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="rounded-lg border border-ocean-100 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-ocean-900">Ações</h2>
      <button
        className="mt-4 h-10 rounded-md bg-ocean-700 px-4 text-sm font-semibold text-white disabled:bg-slate-300"
        disabled={isSubmitting}
        onClick={recalculate}
        type="button"
      >
        Recalcular estado
      </button>
      {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
    </section>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function AdminPhotoEvidenceActions({
  evidenceId,
  disabled
}: {
  evidenceId: string;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function validate() {
    await submit(`/api/admin/photo-evidence/${evidenceId}/validate`, {
      method: "PATCH"
    });
  }

  async function reject() {
    const reason = window.prompt("Motivo da rejeição da evidência:");

    if (!reason?.trim()) {
      setError("A rejeição exige motivo.");
      return;
    }

    await submit(`/api/admin/photo-evidence/${evidenceId}/reject`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason })
    });
  }

  async function submit(url: string, init: RequestInit) {
    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch(url, init);

      if (!response.ok) {
        throw new Error("Não foi possível atualizar a evidência.");
      }

      router.refresh();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Erro ao atualizar evidência."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap gap-2">
        <button
          className="rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white disabled:bg-slate-300"
          disabled={disabled || isSubmitting}
          onClick={validate}
          type="button"
        >
          Validar
        </button>
        <button
          className="rounded-md border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 disabled:text-slate-300"
          disabled={disabled || isSubmitting}
          onClick={reject}
          type="button"
        >
          Rejeitar
        </button>
      </div>
      {error ? <p className="text-xs text-red-700">{error}</p> : null}
    </div>
  );
}

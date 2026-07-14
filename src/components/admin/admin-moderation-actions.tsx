"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function AdminGenerateModerationButton() {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function generateQueue() {
    setMessage(null);
    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/admin/moderation/generate", {
        method: "POST"
      });
      const payload = (await response.json()) as { count?: number; error?: string };

      if (!response.ok) {
        throw new Error(payload.error ?? "Não foi possível gerar a fila.");
      }

      setMessage(`${payload.count ?? 0} itens criados ou atualizados.`);
      router.refresh();
    } catch (generateError) {
      setError(
        generateError instanceof Error
          ? generateError.message
          : "Erro ao gerar fila."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        className="h-10 rounded-md bg-ocean-700 px-4 text-sm font-semibold text-white disabled:bg-slate-300"
        disabled={isSubmitting}
        onClick={generateQueue}
        type="button"
      >
        {isSubmitting ? "A gerar..." : "Gerar fila de moderação"}
      </button>
      {message ? <p className="text-sm text-emerald-700">{message}</p> : null}
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
    </div>
  );
}

export function AdminModerationItemActions({ itemId }: { itemId: string }) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function updateItem(status: "in_review" | "resolved" | "dismissed") {
    setIsSubmitting(true);
    await fetch(`/api/admin/moderation/${itemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status,
        resolutionNote:
          status === "resolved"
            ? "Resolvido no painel de moderação."
            : status === "dismissed"
              ? "Dispensado no painel de moderação."
              : undefined
      })
    });
    setIsSubmitting(false);
    router.refresh();
  }

  return (
    <div className="flex flex-wrap gap-2">
      <button
        className="h-9 rounded-md border border-ocean-200 px-3 text-sm font-semibold text-ocean-800 disabled:text-slate-400"
        disabled={isSubmitting}
        onClick={() => updateItem("in_review")}
        type="button"
      >
        Em revisão
      </button>
      <button
        className="h-9 rounded-md border border-emerald-200 px-3 text-sm font-semibold text-emerald-800 disabled:text-slate-400"
        disabled={isSubmitting}
        onClick={() => updateItem("resolved")}
        type="button"
      >
        Resolvido
      </button>
      <button
        className="h-9 rounded-md border border-slate-200 px-3 text-sm font-semibold text-slate-700 disabled:text-slate-400"
        disabled={isSubmitting}
        onClick={() => updateItem("dismissed")}
        type="button"
      >
        Dispensado
      </button>
    </div>
  );
}

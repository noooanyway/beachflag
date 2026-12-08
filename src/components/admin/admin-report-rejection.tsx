"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function AdminReportRejection({ reportId }: { reportId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function reject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = new FormData(event.currentTarget).get("reason");
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/reports/${reportId}/reject`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason })
      });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error ?? "Não foi possível rejeitar a observação.");
      }
      router.refresh();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Tenta novamente.");
      setBusy(false);
    }
  }

  return (
    <details>
      <summary className="cursor-pointer font-medium text-red-700">Rejeitar</summary>
      <form className="mt-2 grid min-w-40 gap-2" onSubmit={reject}>
        <label className="grid gap-1">
          Motivo da rejeição
          <textarea name="reason" required minLength={3} maxLength={300}
            className="rounded border border-slate-300 p-2" />
        </label>
        <button className="rounded bg-red-700 px-3 py-2 text-white disabled:opacity-50"
          type="submit" disabled={busy}>
          {busy ? "A rejeitar…" : "Confirmar rejeição"}
        </button>
        {error && <p role="alert" className="text-red-700">{error}</p>}
      </form>
    </details>
  );
}

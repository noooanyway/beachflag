"use client";
import { BEACH_WATER_CATEGORY_LABELS } from "@/domain/beaches/visibility";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function AdminCreateBeachForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);

    try {
      const response = await fetch("/api/admin/beaches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.get("name"),
          municipality: formData.get("municipality") || null,
          country: formData.get("country") || "Portugal",
          latitude: Number(formData.get("latitude")),
          longitude: Number(formData.get("longitude")),
          waterCategory: formData.get("waterCategory"),
          hasLifeguard: formData.get("hasLifeguard") === "on",
          status: "active"
        })
      });

      if (!response.ok) {
        throw new Error("Não foi possível criar a praia.");
      }

      event.currentTarget.reset();
      router.refresh();
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : "Erro ao criar praia."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="rounded-lg border border-ocean-100 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-ocean-900">Criar praia</h2>
      <form className="mt-4 grid gap-3 md:grid-cols-6" onSubmit={handleSubmit}>
        <label className="grid gap-1 text-sm text-slate-700">Categoria da praia
          <select name="waterCategory" aria-label="Categoria da praia" className="h-10 rounded border px-3" defaultValue={"unknown"}>
            {Object.entries(BEACH_WATER_CATEGORY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <span className="text-xs">O site público mostra apenas praias costeiras e de estuário ativas. As interiores e por classificar continuam guardadas na administração.</span>
        </label>
        <input
          className="h-10 rounded-md border border-slate-300 px-3 text-sm md:col-span-2"
          name="name"
          placeholder="Nome"
          required
        />
        <input
          className="h-10 rounded-md border border-slate-300 px-3 text-sm"
          name="municipality"
          placeholder="Município"
        />
        <input
          className="h-10 rounded-md border border-slate-300 px-3 text-sm"
          defaultValue="Portugal"
          name="country"
          placeholder="País"
          required
        />
        <input
          className="h-10 rounded-md border border-slate-300 px-3 text-sm"
          name="latitude"
          placeholder="Latitude"
          required
          step="any"
          type="number"
        />
        <input
          className="h-10 rounded-md border border-slate-300 px-3 text-sm"
          name="longitude"
          placeholder="Longitude"
          required
          step="any"
          type="number"
        />
        <label className="flex items-center gap-2 text-sm text-slate-700 md:col-span-2">
          <input name="hasLifeguard" type="checkbox" />
          Tem nadador-salvador
        </label>
        {error ? (
          <p className="text-sm text-red-700 md:col-span-4">{error}</p>
        ) : null}
        <button
          className="h-10 rounded-md bg-ocean-700 px-4 text-sm font-semibold text-white disabled:bg-slate-300 md:col-span-2"
          disabled={isSubmitting}
          type="submit"
        >
          Criar praia
        </button>
      </form>
    </section>
  );
}

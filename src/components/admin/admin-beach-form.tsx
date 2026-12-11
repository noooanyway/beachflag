"use client";
import { BEACH_WATER_CATEGORY_LABELS, type BeachWaterCategory } from "@/domain/beaches/visibility";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

interface AdminBeachFormProps {
  beach: {
    id: string;
    name: string;
    municipality: string | null;
    country: string;
    latitude: number;
    longitude: number;
    hasLifeguard: boolean;
    waterCategory: BeachWaterCategory;
    status: string;
  };
}

export function AdminBeachForm({ beach }: AdminBeachFormProps) {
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
      const response = await fetch(`/api/admin/beaches/${beach.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.get("name"),
          municipality: formData.get("municipality") || null,
          country: formData.get("country"),
          latitude: Number(formData.get("latitude")),
          longitude: Number(formData.get("longitude")),
          waterCategory: formData.get("waterCategory"),
          hasLifeguard: formData.get("hasLifeguard") === "on",
          status: formData.get("status")
        })
      });

      if (!response.ok) {
        throw new Error("Não foi possível atualizar a praia.");
      }

      setMessage("Praia atualizada.");
      router.refresh();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Erro ao atualizar a praia."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="rounded-lg border border-ocean-100 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-ocean-900">
        Editar dados básicos
      </h2>
      <form className="mt-4 grid gap-4" onSubmit={handleSubmit}>
        <label className="grid gap-1 text-sm text-slate-700">Categoria da praia
          <select name="waterCategory" aria-label="Categoria da praia" className="h-10 rounded border px-3" defaultValue={beach.waterCategory}>
            {Object.entries(BEACH_WATER_CATEGORY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <span className="text-xs">O site público mostra apenas praias costeiras e de estuário ativas. As interiores e por classificar continuam guardadas na administração.</span>
        </label>
        <TextInput defaultValue={beach.name} label="Nome" name="name" />
        <TextInput
          defaultValue={beach.municipality ?? ""}
          label="Município"
          name="municipality"
        />
        <TextInput defaultValue={beach.country} label="País" name="country" />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextInput
            defaultValue={String(beach.latitude)}
            label="Latitude"
            name="latitude"
            type="number"
          />
          <TextInput
            defaultValue={String(beach.longitude)}
            label="Longitude"
            name="longitude"
            type="number"
          />
        </div>
        <label className="flex items-center gap-3 text-sm text-slate-700">
          <input
            className="h-4 w-4 rounded border-slate-300 text-ocean-700"
            defaultChecked={beach.hasLifeguard}
            name="hasLifeguard"
            type="checkbox"
          />
          Tem nadador-salvador
        </label>
        <label className="grid gap-2 text-sm font-medium text-slate-800">
          Status
          <select
            className="h-10 rounded-md border border-slate-300 px-3"
            defaultValue={beach.status}
            name="status"
          >
            <option value="active">Ativa</option>
            <option value="inactive">Inativa</option>
          </select>
        </label>
        {message ? <p className="text-sm text-emerald-700">{message}</p> : null}
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        <button
          className="h-10 rounded-md bg-ocean-700 px-4 text-sm font-semibold text-white disabled:bg-slate-300"
          disabled={isSubmitting}
          type="submit"
        >
          Guardar alterações
        </button>
      </form>
    </section>
  );
}

function TextInput({
  label,
  name,
  defaultValue,
  type = "text"
}: {
  label: string;
  name: string;
  defaultValue: string;
  type?: string;
}) {
  return (
    <label className="grid gap-2 text-sm font-medium text-slate-800">
      {label}
      <input
        className="h-10 rounded-md border border-slate-300 px-3"
        defaultValue={defaultValue}
        name={name}
        step={type === "number" ? "any" : undefined}
        type={type}
      />
    </label>
  );
}

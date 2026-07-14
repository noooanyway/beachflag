"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

interface BeachOption {
  id: string;
  name: string;
  municipality: string | null;
}

interface CameraFormValue {
  id?: string;
  beachId: string;
  name: string;
  provider: string | null;
  snapshotUrl: string | null;
  streamUrl: string | null;
  mode: string;
  isActive: boolean;
  notes: string | null;
  roiMetadata: unknown;
}

interface AdminCameraFormProps {
  beaches: BeachOption[];
  camera?: CameraFormValue;
}

const CAMERA_MODES = [
  { value: "fixed", label: "Fixa" },
  { value: "cyclic", label: "Cíclica" },
  { value: "rotating", label: "Rotativa" },
  { value: "unknown", label: "Desconhecida" }
];

export function AdminCameraForm({ beaches, camera }: AdminCameraFormProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isEditing = Boolean(camera?.id);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);

    try {
      const roiMetadata = parseOptionalJson(formData.get("roiMetadata"));
      const response = await fetch(
        isEditing ? `/api/admin/cameras/${camera?.id}` : "/api/admin/cameras",
        {
          method: isEditing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            beachId: formData.get("beachId"),
            name: formData.get("name"),
            provider: formData.get("provider") || null,
            snapshotUrl: formData.get("snapshotUrl") || null,
            streamUrl: formData.get("streamUrl") || null,
            mode: formData.get("mode"),
            isActive: formData.get("isActive") === "on",
            notes: formData.get("notes") || null,
            roiMetadata
          })
        }
      );

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(payload?.error ?? "Não foi possível guardar a câmara.");
      }

      setMessage(isEditing ? "Câmara atualizada." : "Câmara criada.");
      router.refresh();

      if (!isEditing) {
        const payload = (await response.json()) as { camera?: { id: string } };
        if (payload.camera?.id) {
          router.push(`/admin/cameras/${payload.camera.id}`);
        }
      }
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Erro ao guardar a câmara."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="rounded-lg border border-ocean-100 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-ocean-900">
        {isEditing ? "Editar câmara" : "Criar câmara"}
      </h2>
      <form className="mt-4 grid gap-4" onSubmit={handleSubmit}>
        <label className="grid gap-2 text-sm font-medium text-slate-800">
          Praia
          <select
            className="h-10 rounded-md border border-slate-300 px-3"
            defaultValue={camera?.beachId ?? beaches[0]?.id ?? ""}
            name="beachId"
            required
          >
            {beaches.map((beach) => (
              <option key={beach.id} value={beach.id}>
                {beach.name}
                {beach.municipality ? ` · ${beach.municipality}` : ""}
              </option>
            ))}
          </select>
        </label>
        <TextInput defaultValue={camera?.name ?? ""} label="Nome" name="name" />
        <TextInput
          defaultValue={camera?.provider ?? ""}
          label="Provider"
          name="provider"
        />
        <TextInput
          defaultValue={camera?.snapshotUrl ?? ""}
          label="snapshotUrl"
          name="snapshotUrl"
          type="url"
        />
        <TextInput
          defaultValue={camera?.streamUrl ?? ""}
          label="streamUrl"
          name="streamUrl"
          type="url"
        />
        <label className="grid gap-2 text-sm font-medium text-slate-800">
          Modo
          <select
            className="h-10 rounded-md border border-slate-300 px-3"
            defaultValue={camera?.mode ?? "unknown"}
            name="mode"
          >
            {CAMERA_MODES.map((mode) => (
              <option key={mode.value} value={mode.value}>
                {mode.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-3 text-sm text-slate-700">
          <input
            className="h-4 w-4 rounded border-slate-300 text-ocean-700"
            defaultChecked={camera?.isActive ?? true}
            name="isActive"
            type="checkbox"
          />
          Ativa
        </label>
        <Textarea
          defaultValue={camera?.notes ?? ""}
          label="Notas"
          name="notes"
          rows={3}
        />
        <Textarea
          defaultValue={formatJson(camera?.roiMetadata)}
          label="ROI metadata JSON"
          name="roiMetadata"
          rows={8}
        />
        {message ? <p className="text-sm text-emerald-700">{message}</p> : null}
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        <button
          className="h-10 rounded-md bg-ocean-700 px-4 text-sm font-semibold text-white disabled:bg-slate-300"
          disabled={isSubmitting}
          type="submit"
        >
          {isSubmitting ? "A guardar..." : "Guardar câmara"}
        </button>
      </form>
    </section>
  );
}

function parseOptionalJson(value: FormDataEntryValue | null) {
  const text = value?.toString().trim();

  if (!text) {
    return null;
  }

  try {
    const parsed = JSON.parse(text) as unknown;

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error();
    }

    return parsed;
  } catch {
    throw new Error("A ROI metadata tem de ser um objeto JSON válido.");
  }
}

function formatJson(value: unknown) {
  if (!value) {
    return "";
  }

  return JSON.stringify(value, null, 2);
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
        type={type}
      />
    </label>
  );
}

function Textarea({
  label,
  name,
  defaultValue,
  rows
}: {
  label: string;
  name: string;
  defaultValue: string;
  rows: number;
}) {
  return (
    <label className="grid gap-2 text-sm font-medium text-slate-800">
      {label}
      <textarea
        className="rounded-md border border-slate-300 px-3 py-2 font-mono text-sm"
        defaultValue={defaultValue}
        name={name}
        rows={rows}
      />
    </label>
  );
}

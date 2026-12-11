"use client";

import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { CAMERA_CATALOGUE_LABELS, CAMERA_VISIBILITY_LABELS, CAMERA_PERMISSION_LABELS } from "@/domain/cameras/catalogue";

interface BeachOption {
  id: string;
  name: string;
  municipality: string | null;
}

interface CameraFormValue {
  publicPlaybackEnabled?: boolean;
  id?: string;
  beachId: string;
  name: string;
  provider: string | null;
  sourcePageUrl: string | null;
  catalogueStatus: string;
  flagVisibility: string;
  usagePermission: string;
  snapshotUrl: string | null;
  streamUrl: string | null;
  mode: string;
  isActive: boolean;
  notes: string | null;
  roiMetadata: unknown;
  latitude?: number | null;
  longitude?: number | null;
  locationVerified?: boolean;
  locationNotes?: string | null;
}

interface AdminCameraFormProps {
  beaches: BeachOption[];
  camera?: CameraFormValue;
  source?: Pick<CameraFormValue, "name" | "provider" | "sourcePageUrl" | "notes" | "beachId">;
}

const CAMERA_MODES = [
  { value: "fixed", label: "Fixa" },
  { value: "cyclic", label: "Cíclica" },
  { value: "rotating", label: "Rotativa" },
  { value: "unknown", label: "Desconhecida" }
];

const subscribeToHydration = () => () => {};
const clientReady = () => true;
const serverReady = () => false;

export function AdminCameraForm({ beaches, camera: existingCamera, source }: AdminCameraFormProps) {
  const camera: CameraFormValue | undefined = existingCamera ?? (source ? { ...source, catalogueStatus: "candidate", flagVisibility: "unknown", usagePermission: "unknown", snapshotUrl: null, streamUrl: null, mode: "unknown", isActive: false, roiMetadata: null } : undefined);
  const router = useRouter();
  // The detail page is a new document after creation. Its HTML is visible before
  // React attaches handlers; editing then can lose changes or submit a native GET.
  const hydrated = useSyncExternalStore(subscribeToHydration, clientReady, serverReady);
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
            latitude: formData.get("latitude") === "" ? null : Number(formData.get("latitude")),
            longitude: formData.get("longitude") === "" ? null : Number(formData.get("longitude")),
            locationVerified: formData.get("locationVerified") === "on",
            locationNotes: formData.get("locationNotes") || null,
            name: formData.get("name"),
            provider: formData.get("provider") || null,
            sourcePageUrl: formData.get("sourcePageUrl") || null,
            catalogueStatus: formData.get("catalogueStatus"),
            flagVisibility: formData.get("flagVisibility"),
            usagePermission: formData.get("usagePermission"),
            publicPlaybackEnabled: formData.get("publicPlaybackEnabled") === "on",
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
          details?: { formErrors?: string[] };
        } | null;
        throw new Error(payload?.details?.formErrors?.[0] ?? payload?.error ?? "Não foi possível guardar a câmara.");
      }

      setMessage(isEditing ? "Câmara atualizada." : "Câmara criada.");
      if (isEditing) {
        router.refresh();
      } else {
        const payload = (await response.json()) as { camera?: { id: string } };
        if (payload.camera?.id) {
          // A full document load avoids the stalled RSC navigation observed after creation.
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          window.location.assign(`/admin/cameras/${payload.camera.id}`);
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
        {isEditing ? "Editar fonte de imagem" : "Registar câmara candidata"}
      </h2>
      <p className="mt-2 text-sm leading-6 text-slate-600">Começa pela página onde encontraste a câmara. As ligações diretas e a zona da bandeira podem ser configuradas depois. Guardar uma fonte não inicia recolha automática nem análise ML.</p>
      <form className="mt-4 grid gap-4" onSubmit={handleSubmit}>
        <fieldset disabled={!hydrated || isSubmitting} className="contents">
        <fieldset className="grid gap-3 rounded-lg border p-4">
          <legend className="px-2 font-semibold">Localização física da câmara</legend>
          <p className="text-sm text-slate-600">Coordenadas WGS84 em graus decimais. Não copies o ponto da praia como se fosse a posição da câmara. Deixa vazio se não souberes.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-sm">Latitude da câmara<input className="rounded border p-2" type="number" step="any" min="-90" max="90" name="latitude" defaultValue={camera?.latitude ?? ""} /></label>
            <label className="grid gap-1 text-sm">Longitude da câmara<input className="rounded border p-2" type="number" step="any" min="-180" max="180" name="longitude" defaultValue={camera?.longitude ?? ""} /></label>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="locationVerified" defaultChecked={camera?.locationVerified ?? false} />Posição física confirmada</label>
          <label className="grid gap-1 text-sm">Como foi confirmada a localização?<input className="rounded border p-2" name="locationNotes" maxLength={500} defaultValue={camera?.locationNotes ?? ""} placeholder="Fonte, data e método de confirmação" /></label>
        </fieldset>
        <label className="grid gap-2 text-sm font-medium text-slate-800">
          Praia
          <select
            aria-label="Praia"
            className="h-10 rounded-md border border-slate-300 px-3"
            defaultValue={camera?.beachId ?? ""}
            name="beachId"
            required
          >
            <option value="">Escolher praia</option>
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
          label="Fornecedor ou entidade"
          name="provider"
        />
        <TextInput defaultValue={camera?.sourcePageUrl ?? ""} label="Página de origem da câmara" name="sourcePageUrl" type="url" />
        <CatalogueSelect label="Estado da recolha" name="catalogueStatus" value={camera?.catalogueStatus ?? "candidate"} options={CAMERA_CATALOGUE_LABELS} />
        <CatalogueSelect label="Visibilidade da bandeira" name="flagVisibility" value={camera?.flagVisibility ?? "unknown"} options={CAMERA_VISIBILITY_LABELS} />
        <CatalogueSelect label="Autorização de utilização das imagens" name="usagePermission" value={camera?.usagePermission ?? "unknown"} options={CAMERA_PERMISSION_LABELS} />
        <fieldset className="grid gap-2 rounded-lg border border-ocean-200 bg-ocean-50 p-4">
          <legend className="px-2 font-semibold">Visualização pública</legend>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="publicPlaybackEnabled" defaultChecked={camera?.publicPlaybackEnabled ?? false} />Disponibilizar leitor na página pública da praia</label>
          <p className="text-xs leading-5 text-slate-600">Ao ativar, confirma que a associação à praia está correta e que a autorização abrange a visualização pública. A câmara tem de estar ativa e com utilização autorizada. Não é necessário mostrar uma bandeira; esta opção não valida a fonte para ML.</p>
        </fieldset>
        <p className="text-xs leading-5 text-slate-500">Para marcar como validada: confirma a visibilidade e a autorização e indica uma ligação direta de imagem ou vídeo. A validação da fonte não significa que um modelo já consiga reconhecer a bandeira.</p>
        <Textarea defaultValue={camera?.notes ?? ""} label="Notas da recolha e revisão" name="notes" rows={3} />
        <details>
          <summary className="cursor-pointer text-sm font-semibold text-ocean-800">Configuração técnica (opcional nesta fase)</summary>
          <div className="mt-4 grid gap-4">
        <TextInput
          defaultValue={camera?.snapshotUrl ?? ""}
          label="Ligação direta de imagem"
          name="snapshotUrl"
          type="url"
        />
        <TextInput
          defaultValue={camera?.streamUrl ?? ""}
          label="Ligação direta de vídeo"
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
        <Textarea defaultValue={formatJson(camera?.roiMetadata)} label="Zona da bandeira — configuração avançada em JSON" name="roiMetadata" rows={5} />
          </div>
        </details>
        <label className="flex items-center gap-3 text-sm text-slate-700">
          <input
            className="h-4 w-4 rounded border-slate-300 text-ocean-700"
            defaultChecked={camera?.isActive ?? false}
            name="isActive"
            type="checkbox"
          />
          Permitir captura a partir da ligação
        </label>
        {message ? <p className="text-sm text-emerald-700">{message}</p> : null}
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        <button
          className="h-10 rounded-md bg-ocean-700 px-4 text-sm font-semibold text-white disabled:bg-slate-300"
          disabled={!hydrated || isSubmitting}
          type="submit"
        >
          {!hydrated ? "A preparar formulário…" : isSubmitting ? "A guardar..." : "Guardar câmara"}
        </button>
        </fieldset>
      </form>
    </section>
  );
}

function CatalogueSelect({ label, name, value, options }: { label: string; name: string; value: string; options: Record<string, string> }) {
  return <label className="grid gap-2 text-sm font-medium text-slate-800">{label}
    <select aria-label={label} className="h-10 rounded-md border border-slate-300 px-3" name={name} defaultValue={value}>
      {Object.entries(options).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
    </select>
  </label>;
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
    throw new Error("A configuração da zona da bandeira tem de ser um objeto JSON válido.");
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
        required={name === "name"}
        minLength={name === "name" ? 2 : undefined}
        maxLength={type === "url" ? 2048 : 120}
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

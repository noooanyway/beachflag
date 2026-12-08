"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";

export function AdminCameraActions({ cameraId, canCapture = true }: { cameraId: string; canCapture?: boolean }) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  async function captureSnapshot() {
    setMessage(null);
    setError(null);
    setIsCapturing(true);

    try {
      const response = await fetch(
        `/api/admin/cameras/${cameraId}/capture-snapshot`,
        { method: "POST" }
      );

      if (!response.ok) {
        throw new Error(await readApiError(response));
      }

      setMessage("Snapshot capturado.");
      router.refresh();
    } catch (captureError) {
      setError(
        captureError instanceof Error
          ? captureError.message
          : "Erro ao capturar snapshot."
      );
    } finally {
      setIsCapturing(false);
    }
  }

  async function uploadSnapshot(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    setError(null);
    setIsUploading(true);

    try {
      const formData = new FormData(event.currentTarget);
      const response = await fetch(
        `/api/admin/cameras/${cameraId}/upload-snapshot`,
        {
          method: "POST",
          body: formData
        }
      );

      if (!response.ok) {
        throw new Error(await readApiError(response));
      }

      setMessage("Snapshot carregado.");
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      router.refresh();
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "Erro ao carregar snapshot."
      );
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <section className="rounded-lg border border-ocean-100 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-ocean-900">Snapshots</h2>
      <div className="mt-4 grid gap-4">
        <button
          className="h-10 rounded-md bg-ocean-700 px-4 text-sm font-semibold text-white disabled:bg-slate-300"
          disabled={isCapturing || !canCapture}
          onClick={captureSnapshot}
          type="button"
        >
          {isCapturing ? "A capturar..." : "Capturar snapshot da URL"}
        </button>
        <form className="grid gap-3" onSubmit={uploadSnapshot}>
          <label className="grid gap-2 text-sm font-medium text-slate-800">
            Upload manual
            <input
              ref={fileInputRef}
              accept="image/jpeg,image/png,image/webp"
              className="rounded-md border border-slate-300 px-3 py-2"
              name="snapshot"
              type="file"
            />
          </label>
          <button
            className="h-10 rounded-md border border-ocean-200 px-4 text-sm font-semibold text-ocean-800 disabled:text-slate-400"
            disabled={isUploading}
            type="submit"
          >
            {isUploading ? "A carregar..." : "Carregar snapshot"}
          </button>
        </form>
        {message ? <p className="text-sm text-emerald-700">{message}</p> : null}
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
      </div>
    </section>
  );
}

async function readApiError(response: Response) {
  const payload = (await response.json().catch(() => null)) as {
    error?: string;
  } | null;

  return payload?.error ?? "Pedido inválido.";
}

import Link from "next/link";
import { AdminCameraTable } from "@/components/admin/admin-camera-table";
import { AdminShell } from "@/components/admin/admin-shell";
import { ErrorState } from "@/components/error-state";
import { isAdminServerContextAuthorized } from "@/lib/admin/auth";
import { listAdminCameras } from "@/lib/db/cameras";

export const dynamic = "force-dynamic";

export default async function AdminCamerasPage() {
  const authorized = await isAdminServerContextAuthorized({ requireAdmin: true });
  const result = authorized ? await loadCameras() : null;

  return (
    <AdminShell
      authorized={authorized}
      description="Gere câmaras de praia, snapshotUrl, streamUrl e histórico de snapshots para validação manual futura."
      title="Câmaras"
    >
      {result?.ok ? (
        <div className="grid gap-5">
          <div>
            <Link
              className="inline-flex h-10 items-center rounded-md bg-ocean-700 px-4 text-sm font-semibold text-white"
              href="/admin/cameras/new"
            >
              Criar câmara
            </Link>
          </div>
          <AdminCameraTable cameras={result.cameras} />
        </div>
      ) : (
        <ErrorState
          description={
            result?.error ??
            "Inicia sessão com uma conta de administrador para aceder a esta área."
          }
        />
      )}
    </AdminShell>
  );
}

async function loadCameras() {
  try {
    return { ok: true as const, cameras: await listAdminCameras() };
  } catch {
    return {
      ok: false as const,
      error:
        "Não foi possível carregar câmaras. Confirma a ligação à base de dados."
    };
  }
}


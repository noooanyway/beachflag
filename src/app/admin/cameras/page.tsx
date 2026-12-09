import Link from "next/link";
import { AdminCameraTable } from "@/components/admin/admin-camera-table";
import { AdminShell } from "@/components/admin/admin-shell";
import { ErrorState } from "@/components/error-state";
import { isAdminServerContextAuthorized } from "@/lib/admin/auth";
import { listAdminCameras } from "@/lib/db/cameras";
import { CAMERA_CATALOGUE_LABELS } from "@/domain/cameras/catalogue";

export const dynamic = "force-dynamic";

export default async function AdminCamerasPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const authorized = await isAdminServerContextAuthorized({ requireAdmin: true });
  const params = await searchParams;
  const filters = { query: typeof params.query === "string" ? params.query : "", status: typeof params.status === "string" ? params.status : "" };
  const result = authorized ? await loadCameras(filters) : null;

  return (
    <AdminShell
      authorized={authorized}
      description="Recolhe e organiza câmaras por praia. Revê a fonte, a visibilidade da bandeira e a possibilidade de usar imagens antes da futura integração ML."
      title="Catálogo de câmaras"
    >
      {result?.ok ? (
        <div className="grid gap-5">
          <div>
            <Link className="mr-3 inline-flex h-10 items-center rounded-md bg-ocean-700 px-4 text-sm font-semibold text-white" href="/admin/cameras/map">Mapa de câmaras</Link>
            <Link className="mr-3 inline-flex h-10 items-center rounded-md border border-ocean-700 px-4 text-sm font-semibold text-ocean-700" href="/admin/cameras/ml-preparation">Preparação ML</Link>
            <Link className="mr-3 inline-flex h-10 items-center rounded-md border border-ocean-700 px-4 text-sm font-semibold text-ocean-700" href="/admin/cameras/discovery">Consultar fontes encontradas</Link>
            <Link
              className="inline-flex h-10 items-center rounded-md bg-ocean-700 px-4 text-sm font-semibold text-white"
              href="/admin/cameras/new"
            >
              Registar câmara candidata
            </Link>
          </div>
          <form className="flex flex-wrap gap-3 rounded-lg border bg-white p-4" role="search">
            <label className="grid flex-1 gap-1 text-sm">Pesquisar câmaras
              <input className="h-10 rounded border px-3" name="query" maxLength={120} defaultValue={filters.query} placeholder="Câmara, praia ou fornecedor" />
            </label>
            <label className="grid gap-1 text-sm">Estado da recolha
              <select className="h-10 rounded border px-3" name="status" defaultValue={filters.status}>
                <option value="">Todos</option>{Object.entries(CAMERA_CATALOGUE_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </label>
            <button className="self-end rounded bg-ocean-700 px-4 py-2 text-sm text-white">Filtrar câmaras</button>
          </form>
          <p className="text-sm text-slate-600">{result.cameras.length} fontes encontradas · Recolha de fontes → revisão manual → amostras de imagem → ML numa etapa posterior.</p>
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

async function loadCameras(filters: { query: string; status: string }) {
  try {
    return { ok: true as const, cameras: await listAdminCameras(filters) };
  } catch {
    return {
      ok: false as const,
      error:
        "Não foi possível carregar câmaras. Confirma a ligação à base de dados."
    };
  }
}


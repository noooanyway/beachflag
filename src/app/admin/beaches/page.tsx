import { AdminBeachTable } from "@/components/admin/admin-beach-table";
import Link from "next/link";
import { AdminCreateBeachForm } from "@/components/admin/admin-create-beach-form";
import { AdminShell } from "@/components/admin/admin-shell";
import { ErrorState } from "@/components/error-state";
import { isAdminServerContextAuthorized } from "@/lib/admin/auth";
import { getAdminBeachPage } from "@/lib/db/admin";

export const dynamic = "force-dynamic";

export default async function AdminBeachesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const authorized = await isAdminServerContextAuthorized({ requireAdmin: true });
  const result = authorized ? await loadBeaches(await searchParams) : null;

  return (
    <AdminShell
      authorized={authorized}
      description="Lista e abre cada praia para editar dados básicos, recalcular estado e gerir overrides."
      title="Praias"
    >
      {result?.ok ? (
        <div className="grid gap-5">
          <AdminCreateBeachForm />
          <form className="flex flex-wrap gap-3 rounded-lg border bg-white p-4" role="search">
            <label className="grid flex-1 gap-1 text-sm">Pesquisar praias
              <input className="h-10 rounded-md border px-3" name="query" defaultValue={result.pagination.query} maxLength={120} placeholder="Nome, município ou código APA" />
            </label>
            <label className="grid gap-1 text-sm">Estado administrativo
              <select className="h-10 rounded-md border px-3" name="status" defaultValue={result.pagination.status}>
                <option value="all">Todas</option><option value="active">Ativas</option><option value="inactive">Inativas</option>
              </select>
            </label>
            <button className="self-end rounded-md bg-ocean-700 px-4 py-2 text-sm text-white">Pesquisar</button>
          </form>
          <p className="text-sm text-slate-600">{result.pagination.total} praias · Página {result.pagination.page} de {result.pagination.pages}</p>
          <AdminBeachTable beaches={result.beaches} />
          <nav aria-label="Paginação das praias" className="flex justify-between gap-4 text-sm font-semibold text-ocean-800">
            {result.pagination.page > 1 ? <Link href={pageLink(result.pagination, result.pagination.page - 1)}>Página anterior</Link> : <span />}
            {result.pagination.page < result.pagination.pages && <Link href={pageLink(result.pagination, result.pagination.page + 1)}>Página seguinte</Link>}
          </nav>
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

async function loadBeaches(input: unknown) {
  try {
    return { ok: true as const, ...await getAdminBeachPage(input) };
  } catch {
    return {
      ok: false as const,
      error:
        "Não foi possível carregar praias. Confirma a ligação à base de dados."
    };
  }
}

function pageLink(filters: { query: string; status: string; pageSize: number }, page: number) {
  return `/admin/beaches?${new URLSearchParams({ query: filters.query, status: filters.status, pageSize: String(filters.pageSize), page: String(page) })}`;
}


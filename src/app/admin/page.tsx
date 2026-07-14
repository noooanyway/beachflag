import Link from "next/link";
import { AdminShell } from "@/components/admin/admin-shell";
import { AdminSummaryCards } from "@/components/admin/admin-summary-cards";
import { ErrorState } from "@/components/error-state";
import { FlagStatusBadge } from "@/components/flag-status-badge";
import { isAdminServerContextAuthorized } from "@/lib/admin/auth";
import { getAdminSummary } from "@/lib/db/admin";
import { formatFlagColor } from "@/lib/ui/format";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const authorized = await isAdminServerContextAuthorized();
  const result = authorized ? await loadSummary() : null;

  return (
    <AdminShell
      authorized={authorized}
      description="Visão rápida do estado da plataforma, reports recentes e praias que precisam de atenção."
      title="Dashboard"
    >
      {result?.ok ? (
        <div className="grid gap-6">
          <AdminSummaryCards summary={result.summary} />
          <section className="rounded-lg border border-ocean-100 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-ocean-900">
              Praias a rever
            </h2>
            <div className="mt-4 grid gap-3">
              {result.summary.attentionBeaches.length ? (
                result.summary.attentionBeaches.map((beach) => (
                  <Link
                    className="flex flex-col gap-2 rounded-md border border-slate-200 p-3 transition hover:border-ocean-300 sm:flex-row sm:items-center sm:justify-between"
                    href={`/admin/beaches/${beach.slug}`}
                    key={beach.id}
                  >
                    <div>
                      <p className="font-medium text-slate-900">{beach.name}</p>
                      <p className="text-sm text-slate-600">
                        {beach.municipality ?? "Município por definir"} ·{" "}
                        {formatFlagColor(beach.currentState?.currentColor)}
                      </p>
                    </div>
                    <FlagStatusBadge status={beach.currentState?.status} />
                  </Link>
                ))
              ) : (
                <p className="text-sm text-slate-600">
                  Não há praias em conflito, stale, low confidence ou candidate.
                </p>
              )}
            </div>
          </section>
        </div>
      ) : (
        <ErrorState
          description={
            result?.error ??
            "Inicia sessão com uma conta de moderador ou administrador para aceder ao painel."
          }
        />
      )}
    </AdminShell>
  );
}

async function loadSummary() {
  try {
    return { ok: true as const, summary: await getAdminSummary() };
  } catch {
    return {
      ok: false as const,
      error:
        "Não foi possível carregar o dashboard. Confirma a ligação à base de dados."
    };
  }
}

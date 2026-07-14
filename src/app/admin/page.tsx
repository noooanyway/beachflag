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
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-ocean-900">
                  Praias que precisam de atenção
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Estados em conflito, baixa confiança, candidate, stale ou sem
                  dados recentes.
                </p>
              </div>
              <Link
                className="h-9 rounded-md border border-ocean-200 px-3 py-2 text-sm font-semibold text-ocean-800"
                href="/admin/moderation"
              >
                Abrir moderação
              </Link>
            </div>
            <div className="mt-4 grid gap-3">
              {result.summary.attentionBeaches.length ? (
                result.summary.attentionBeaches.map((beach) => (
                  <Link
                    className="grid gap-2 rounded-md border border-slate-200 p-3 transition hover:border-ocean-300 sm:grid-cols-[1fr_auto] sm:items-center"
                    href={`/admin/beaches/${beach.slug}`}
                    key={beach.id}
                  >
                    <div>
                      <p className="font-medium text-slate-900">{beach.name}</p>
                      <p className="text-sm text-slate-600">
                        {beach.municipality ?? "Município por definir"} ·{" "}
                        {formatFlagColor(beach.currentState?.currentColor)}
                      </p>
                      <p className="mt-1 text-sm text-slate-700">
                        {beach.reason} Ação recomendada: {beach.recommendedAction}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                        {beach.priority}
                      </span>
                      <FlagStatusBadge status={beach.currentState?.status} />
                    </div>
                  </Link>
                ))
              ) : (
                <p className="text-sm text-slate-600">
                  Não há praias que precisem de revisão neste momento.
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

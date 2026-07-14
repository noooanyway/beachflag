import Link from "next/link";
import { AdminReputationAdjustmentForm } from "@/components/admin/admin-reputation-adjustment-form";
import { AdminShell } from "@/components/admin/admin-shell";
import { ErrorState } from "@/components/error-state";
import {
  formatUserRole,
  formatUserStatus,
  formatVerifiedType
} from "@/domain/auth/roles";
import { isAdminServerContextAuthorized } from "@/lib/admin/auth";
import { getAdminUser } from "@/lib/db/admin-users";
import {
  listUserReportHistory,
  listUserReputationEvents
} from "@/lib/db/reputation";
import { formatFlagColor, formatRelativeTime } from "@/lib/ui/format";

export const dynamic = "force-dynamic";

interface AdminUserDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminUserDetailPage({
  params
}: AdminUserDetailPageProps) {
  const authorized = await isAdminServerContextAuthorized({ requireAdmin: true });
  const { id } = await params;
  const result = authorized ? await loadUserDetail(id) : null;

  return (
    <AdminShell
      authorized={authorized}
      description="Histórico, reputação e ações de moderação sobre o utilizador."
      title="Detalhe do utilizador"
    >
      {result?.ok ? (
        <div className="grid gap-6">
          <section className="rounded-lg border border-ocean-100 bg-white p-5 shadow-sm">
            <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-start">
              <div>
                <h2 className="text-xl font-semibold text-ocean-900">
                  {result.user.displayName ?? "Sem nome"}
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  {result.user.email ?? "Sem email"}
                </p>
                <p className="mt-2 text-sm text-slate-700">
                  {formatUserRole(result.user.role)} ·{" "}
                  {formatUserStatus(result.user.status)} ·{" "}
                  {formatVerifiedType(result.user.verifiedType)}
                </p>
                <p className="mt-2 text-sm text-slate-700">
                  Criado {formatRelativeTime(result.user.createdAt)}
                  {result.user.lastLoginAt
                    ? ` · último login ${formatRelativeTime(result.user.lastLoginAt)}`
                    : ""}
                </p>
              </div>
              <div className="rounded-lg bg-ocean-50 px-4 py-3 text-sm text-ocean-900">
                <p className="text-xs font-semibold uppercase tracking-wide">
                  Reputação
                </p>
                <p className="mt-1 text-2xl font-bold">
                  {result.user.reputationScore.toFixed(0)}
                </p>
                <p className="mt-1 text-xs">
                  {result.user.isTrusted ? "Trusted ativo" : "Trusted inativo"}
                </p>
              </div>
            </div>
          </section>

          <AdminReputationAdjustmentForm userId={result.user.id} />

          <section className="rounded-lg border border-ocean-100 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-ocean-900">
              Histórico de reports
            </h2>
            <div className="mt-4 grid gap-2">
              {result.reports.length ? (
                result.reports.map((report) => (
                  <Link
                    className="grid gap-1 rounded-md border border-slate-200 p-3 text-sm transition hover:border-ocean-300"
                    href={`/admin/beaches/${report.beachSlug}`}
                    key={report.id}
                  >
                    <span className="font-medium text-slate-900">
                      {report.beachName} · {formatFlagColor(report.color)}
                    </span>
                    <span className="text-slate-600">
                      {report.sourceType} · {formatRelativeTime(report.reportedAt)}
                      {report.hasPhoto ? " · com foto" : ""}
                      {report.reputationPoints
                        ? ` · ${report.reputationPoints > 0 ? "+" : ""}${
                            report.reputationPoints
                          } pontos`
                        : ""}
                    </span>
                  </Link>
                ))
              ) : (
                <p className="text-sm text-slate-600">Sem reports registados.</p>
              )}
            </div>
          </section>

          <section className="rounded-lg border border-ocean-100 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-ocean-900">
              Eventos de reputação
            </h2>
            <div className="mt-4 grid gap-2">
              {result.reputationEvents.length ? (
                result.reputationEvents.map((event) => (
                  <article
                    className="rounded-md border border-slate-200 p-3 text-sm"
                    key={event.id}
                  >
                    <p className="font-medium text-slate-900">
                      {event.points > 0 ? "+" : ""}
                      {event.points} pontos · {event.type}
                    </p>
                    <p className="mt-1 text-slate-600">
                      {event.reason} · {formatRelativeTime(event.createdAt)}
                      {event.beachName ? ` · ${event.beachName}` : ""}
                    </p>
                  </article>
                ))
              ) : (
                <p className="text-sm text-slate-600">
                  Sem eventos de reputação.
                </p>
              )}
            </div>
          </section>
        </div>
      ) : (
        <ErrorState
          description={
            result?.error ??
            "Inicia sessão com uma conta de administrador para ver utilizadores."
          }
        />
      )}
    </AdminShell>
  );
}

async function loadUserDetail(id: string) {
  try {
    const [user, reports, reputationEvents] = await Promise.all([
      getAdminUser(id),
      listUserReportHistory(id, 50),
      listUserReputationEvents(id, 50)
    ]);

    return { ok: true as const, user, reports, reputationEvents };
  } catch {
    return {
      ok: false as const,
      error: "Não foi possível carregar o utilizador."
    };
  }
}

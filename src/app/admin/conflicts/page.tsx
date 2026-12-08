import Link from "next/link";
import { AdminReportRejection } from "@/components/admin/admin-report-rejection";
import { AdminShell } from "@/components/admin/admin-shell";
import { ErrorState } from "@/components/error-state";
import { FlagStatusBadge } from "@/components/flag-status-badge";
import { isAdminServerContextAuthorized } from "@/lib/admin/auth";
import { listAdminConflicts } from "@/lib/db/moderation-queue";
import { formatFlagColor, formatRelativeTime } from "@/lib/ui/format";

export const dynamic = "force-dynamic";

export default async function AdminConflictsPage() {
  const authorized = await isAdminServerContextAuthorized();
  const result = authorized ? await loadConflicts() : null;

  return (
    <AdminShell
      authorized={authorized}
      description="Praias em conflito, a confirmar ou com observações insuficientes."
      title="Conflitos"
    >
      {result?.ok ? (
        <section className="grid gap-4">
          {result.conflicts.map((beach) => (
            <article
              className="rounded-lg border border-ocean-100 bg-white p-5 shadow-sm"
              key={beach.id}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-ocean-900">
                    {beach.name}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {beach.municipality ?? "Município por definir"} ·{" "}
                    {formatFlagColor(beach.color)} ·{" "}
                    {formatRelativeTime(beach.calculatedAt)}
                  </p>
                  <p className="mt-2 text-sm text-slate-700">
                    <span className="font-semibold">Motivo:</span> {beach.reason}
                  </p>
                  <p className="text-sm text-slate-700">
                    <span className="font-semibold">Prioridade:</span>{" "}
                    {beach.priority}
                  </p>
                </div>
                <FlagStatusBadge status={beach.status} />
              </div>

              {beach.scoresByColor.length ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  {beach.scoresByColor.map((score, index) => (
                    <span
                      className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700"
                      key={`${beach.id}-${index}`}
                    >
                      {String(
                        typeof score === "object" &&
                          score !== null &&
                          "color" in score
                          ? score.color
                          : "cor"
                      )}
                      :{" "}
                      {String(
                        typeof score === "object" &&
                          score !== null &&
                          "score" in score
                          ? score.score
                          : "n/d"
                      )}
                    </span>
                  ))}
                </div>
              ) : null}

              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  className="h-9 rounded-md bg-ocean-700 px-3 py-2 text-sm font-semibold text-white"
                  href={`/admin/beaches/${beach.slug}`}
                >
                  Abrir detalhe
                </Link>
                <Link
                  className="h-9 rounded-md border border-ocean-200 px-3 py-2 text-sm font-semibold text-ocean-800"
                  href="/admin/moderation?status=open"
                >
                  Ver fila
                </Link>
              </div>
              <div className="mt-4 grid gap-2 text-sm">
                {beach.reports.slice(0, 3).map((report) => (
                  <div className="grid gap-2 rounded-md bg-slate-50 px-3 py-2" key={report.id}>
                    <p>
                      {formatFlagColor(report.color)} · {report.sourceType} ·{" "}
                      {formatRelativeTime(report.reportedAt)}
                      {report.userName ? ` · ${report.userName}` : ""}
                    </p>
                    <AdminReportRejection reportId={report.id} />
                  </div>
                ))}
              </div>
            </article>
          ))}
          {!result.conflicts.length ? (
            <ErrorState description="Não há conflitos ou praias a rever neste momento." />
          ) : null}
        </section>
      ) : (
        <ErrorState
          description={result?.error ?? "Sem permissão para aceder a conflitos."}
        />
      )}
    </AdminShell>
  );
}

async function loadConflicts() {
  try {
    return { ok: true as const, conflicts: await listAdminConflicts() };
  } catch {
    return {
      ok: false as const,
      error: "Não foi possível carregar conflitos."
    };
  }
}

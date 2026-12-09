import Link from "next/link";
import { AdminBeachActions } from "@/components/admin/admin-beach-actions";
import { AdminBeachForm } from "@/components/admin/admin-beach-form";
import { AdminModerationEvents } from "@/components/admin/admin-moderation-events";
import { AdminOverrideForm } from "@/components/admin/admin-override-form";
import { AdminRecentReportsTable } from "@/components/admin/admin-recent-reports-table";
import { AdminShell } from "@/components/admin/admin-shell";
import { AdminStateBreakdown } from "@/components/admin/admin-state-breakdown";
import { ErrorState } from "@/components/error-state";
import { getCurrentSessionFromServerContext, isSessionAuthorized } from "@/lib/admin/auth";
import { getAdminBeachDetail } from "@/lib/db/admin";
import { formatFlagColor, formatRelativeTime } from "@/lib/ui/format";

export const dynamic = "force-dynamic";

interface AdminBeachDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminBeachDetailPage({
  params
}: AdminBeachDetailPageProps) {
  const session = await getCurrentSessionFromServerContext({ allowLocalAdmin: true });
  const authorized = isSessionAuthorized(session);
  const canManageBeach = isSessionAuthorized(session, { requireAdmin: true });
  const { id } = await params;
  const result = authorized ? await loadBeach(id) : null;

  return (
    <AdminShell
      authorized={authorized}
      description="Detalhe administrativo da praia, breakdown do cálculo e ações de moderação."
      title={result?.ok ? result.beach.name : "Praia"}
    >
      {result?.ok ? (
        <div className="grid gap-6">
          <AdminStateBreakdown
            reason={result.beach.breakdownReason}
            state={result.beach.currentState}
          />
          <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
            <div className="grid gap-6">
              {canManageBeach && <AdminBeachActions beachId={result.beach.id} />}
              <AdminOverrideForm
                activeOverride={result.beach.activeOverride}
                beachId={result.beach.id}
              />
              {canManageBeach && <AdminBeachForm beach={result.beach} />}
            </div>
            <div className="grid gap-6">
              <AdminRecentReportsTable reports={result.beach.reports} />
              <section className="rounded-lg border border-ocean-100 bg-white p-5 shadow-sm">
                <h2 className="text-lg font-semibold text-ocean-900">
                  Câmaras associadas
                </h2>
                <ul className="mt-3 grid gap-3 text-sm text-slate-700">
                  {result.beach.cameras.length ? (
                    result.beach.cameras.map((camera) => (
                      <li
                        className="grid gap-2 rounded-md bg-slate-50 px-3 py-3"
                        key={camera.id}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Link
                            className="font-medium text-ocean-800 hover:text-ocean-900"
                            href={`/admin/cameras/${camera.id}`}
                          >
                            {camera.name}
                          </Link>
                          <span>{camera.isActive ? "Ativa" : "Inativa"}</span>
                        </div>
                        <p>
                          {camera.provider ?? "Sem provider"} · {camera.mode} ·{" "}
                          {formatRelativeTime(camera.lastSnapshotAt)}
                        </p>
                        {camera.snapshots.length ? (
                          <ul className="grid gap-1">
                            {camera.snapshots.map((snapshot) => (
                              <li key={snapshot.id}>
                                <a
                                  className="text-ocean-800 hover:text-ocean-900"
                                  href={snapshot.imageUrl}
                                  rel="noreferrer"
                                  target="_blank"
                                >
                                  {formatRelativeTime(snapshot.capturedAt)}
                                </a>{" "}
                                · {snapshot.usabilityStatus} ·{" "}
                                {snapshot.observedFlagColor
                                  ? formatFlagColor(snapshot.observedFlagColor)
                                  : "Sem cor observada"}
                                {snapshot.duplicateDetected ? " · duplicado" : ""}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p>Sem snapshots.</p>
                        )}
                      </li>
                    ))
                  ) : (
                    <li>Sem câmaras associadas.</li>
                  )}
                </ul>
              </section>
              <AdminModerationEvents events={result.beach.moderationEvents} />
            </div>
          </div>
        </div>
      ) : (
        <ErrorState
          description={
            result?.error ??
            "Inicia sessão com uma conta de moderação ou administração."
          }
        />
      )}
    </AdminShell>
  );
}

async function loadBeach(id: string) {
  try {
    return { ok: true as const, beach: await getAdminBeachDetail(id) };
  } catch {
    return {
      ok: false as const,
      error:
        "Não foi possível carregar a praia. Confirma a ligação à base de dados."
    };
  }
}


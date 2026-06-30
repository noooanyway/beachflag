import { AdminBeachActions } from "@/components/admin/admin-beach-actions";
import { AdminBeachForm } from "@/components/admin/admin-beach-form";
import { AdminModerationEvents } from "@/components/admin/admin-moderation-events";
import { AdminOverrideForm } from "@/components/admin/admin-override-form";
import { AdminRecentReportsTable } from "@/components/admin/admin-recent-reports-table";
import { AdminShell } from "@/components/admin/admin-shell";
import { AdminStateBreakdown } from "@/components/admin/admin-state-breakdown";
import { ErrorState } from "@/components/error-state";
import { isAdminServerContextAuthorized } from "@/lib/admin/auth";
import { getAdminBeachDetail } from "@/lib/db/admin";

export const dynamic = "force-dynamic";

interface AdminBeachDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminBeachDetailPage({
  params
}: AdminBeachDetailPageProps) {
  const authorized = await isAdminServerContextAuthorized();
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
              <AdminBeachActions beachId={result.beach.id} />
              <AdminOverrideForm
                activeOverride={result.beach.activeOverride}
                beachId={result.beach.id}
              />
              <AdminBeachForm beach={result.beach} />
            </div>
            <div className="grid gap-6">
              <AdminRecentReportsTable reports={result.beach.reports} />
              <section className="rounded-lg border border-ocean-100 bg-white p-5 shadow-sm">
                <h2 className="text-lg font-semibold text-ocean-900">
                  Câmaras associadas
                </h2>
                <ul className="mt-3 grid gap-2 text-sm text-slate-700">
                  {result.beach.cameras.length ? (
                    result.beach.cameras.map((camera) => (
                      <li
                        className="rounded-md bg-slate-50 px-3 py-2"
                        key={camera.id}
                      >
                        {camera.name} · {camera.provider ?? "Sem provider"} ·{" "}
                        {camera.isActive ? "Ativa" : "Inativa"}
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
            "Define ADMIN_ACCESS_TOKEN no .env e inicia sessão para aceder ao painel."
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

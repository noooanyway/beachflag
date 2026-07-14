import { AdminGenerateModerationButton } from "@/components/admin/admin-moderation-actions";
import { AdminModerationTable } from "@/components/admin/admin-moderation-table";
import { AdminShell } from "@/components/admin/admin-shell";
import { ErrorState } from "@/components/error-state";
import { isAdminServerContextAuthorized } from "@/lib/admin/auth";
import { listModerationQueue } from "@/lib/db/moderation-queue";

export const dynamic = "force-dynamic";

interface AdminModerationPageProps {
  searchParams: Promise<{ status?: string; type?: string; priority?: string }>;
}

export default async function AdminModerationPage({
  searchParams
}: AdminModerationPageProps) {
  const authorized = await isAdminServerContextAuthorized();
  const filters = await searchParams;
  const result = authorized ? await loadQueue(filters) : null;

  return (
    <AdminShell
      authorized={authorized}
      description="Fila de moderação para reports suspeitos, conflitos, fotos pendentes e praias stale."
      title="Fila de moderação"
    >
      {result?.ok ? (
        <div className="grid gap-5">
          <AdminGenerateModerationButton />
          <AdminModerationTable items={result.items} />
        </div>
      ) : (
        <ErrorState
          description={
            result?.error ??
            "Inicia sessão com uma conta de moderador ou administrador."
          }
        />
      )}
    </AdminShell>
  );
}

async function loadQueue(filters: {
  status?: string;
  type?: string;
  priority?: string;
}) {
  try {
    return {
      ok: true as const,
      items: await listModerationQueue({
        status: filters.status && filters.status.trim() ? filters.status : "open",
        type: filters.type && filters.type.trim() ? filters.type : undefined,
        priority:
          filters.priority && filters.priority.trim()
            ? filters.priority
            : undefined
      })
    };
  } catch {
    return {
      ok: false as const,
      error: "Não foi possível carregar a fila de moderação."
    };
  }
}

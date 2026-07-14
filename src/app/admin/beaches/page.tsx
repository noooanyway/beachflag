import { AdminBeachTable } from "@/components/admin/admin-beach-table";
import { AdminCreateBeachForm } from "@/components/admin/admin-create-beach-form";
import { AdminShell } from "@/components/admin/admin-shell";
import { ErrorState } from "@/components/error-state";
import { isAdminServerContextAuthorized } from "@/lib/admin/auth";
import { getAdminBeaches } from "@/lib/db/admin";

export const dynamic = "force-dynamic";

export default async function AdminBeachesPage() {
  const authorized = await isAdminServerContextAuthorized({ requireAdmin: true });
  const result = authorized ? await loadBeaches() : null;

  return (
    <AdminShell
      authorized={authorized}
      description="Lista e abre cada praia para editar dados básicos, recalcular estado e gerir overrides."
      title="Praias"
    >
      {result?.ok ? (
        <div className="grid gap-5">
          <AdminCreateBeachForm />
          <AdminBeachTable beaches={result.beaches} />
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

async function loadBeaches() {
  try {
    return { ok: true as const, beaches: await getAdminBeaches() };
  } catch {
    return {
      ok: false as const,
      error:
        "Não foi possível carregar praias. Confirma a ligação à base de dados."
    };
  }
}


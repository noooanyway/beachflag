import { AdminCameraForm } from "@/components/admin/admin-camera-form";
import { AdminShell } from "@/components/admin/admin-shell";
import { ErrorState } from "@/components/error-state";
import { isAdminServerContextAuthorized } from "@/lib/admin/auth";
import { getAdminBeachOptions } from "@/lib/db/admin";

export const dynamic = "force-dynamic";

export default async function NewAdminCameraPage() {
  const authorized = await isAdminServerContextAuthorized({ requireAdmin: true });
  const result = authorized ? await loadBeaches() : null;

  return (
    <AdminShell
      authorized={authorized}
      description="Guarda uma câmara candidata com a praia e a página de origem. Revê a fonte e acrescenta as ligações técnicas quando estiverem disponíveis."
      title="Nova câmara"
    >
      {result?.ok ? (
        <AdminCameraForm beaches={result.beaches} />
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
    return { ok: true as const, beaches: await getAdminBeachOptions() };
  } catch {
    return {
      ok: false as const,
      error:
        "Não foi possível carregar praias. Confirma a ligação à base de dados."
    };
  }
}


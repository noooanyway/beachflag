import { AdminPhotoEvidenceTable } from "@/components/admin/admin-photo-evidence-table";
import { AdminShell } from "@/components/admin/admin-shell";
import { ErrorState } from "@/components/error-state";
import { isAdminServerContextAuthorized } from "@/lib/admin/auth";
import { listRecentPhotoEvidence } from "@/lib/db/photo-evidence";

export const dynamic = "force-dynamic";

export default async function AdminPhotoEvidencePage() {
  const authorized = await isAdminServerContextAuthorized();
  const result = authorized ? await loadPhotoEvidence() : null;

  return (
    <AdminShell
      authorized={authorized}
      description="Valida, rejeita e acompanha evidências fotográficas associadas a reports."
      title="Evidência fotográfica"
    >
      {result?.ok ? (
        <AdminPhotoEvidenceTable evidence={result.photoEvidence} />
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

async function loadPhotoEvidence() {
  try {
    return {
      ok: true as const,
      photoEvidence: await listRecentPhotoEvidence(100)
    };
  } catch {
    return {
      ok: false as const,
      error:
        "Não foi possível carregar evidências fotográficas. Confirma a ligação à base de dados."
    };
  }
}

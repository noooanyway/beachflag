import { PUBLIC_BEACH_WHERE } from "@/domain/beaches/visibility";
import { AdminCameraForm } from "@/components/admin/admin-camera-form";
import { AdminShell } from "@/components/admin/admin-shell";
import { ErrorState } from "@/components/error-state";
import { isAdminServerContextAuthorized } from "@/lib/admin/auth";
import { getAdminBeachOptions } from "@/lib/db/admin";
import { cameraDiscovery } from "@/lib/db/camera-discovery";
import { discoveryNotes, matchCameraBeach } from "@/domain/cameras/discovery";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export default async function NewAdminCameraPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const authorized = await isAdminServerContextAuthorized({ requireAdmin: true });
  const result = authorized ? await loadBeaches() : null;
  const params = await searchParams;
  const found = authorized && typeof params.source === "string" ? cameraDiscovery.sources.find((source) => source.sourcePageUrl === params.source) : undefined;
  const sourceBeaches = found && result?.ok ? await prisma.beach.findMany({ where: PUBLIC_BEACH_WHERE, select: { id: true, name: true, municipality: true, latitude: true, longitude: true } }) : [];
  const source = found ? { name: found.name, provider: found.provider, sourcePageUrl: found.sourcePageUrl,
    notes: discoveryNotes(found, cameraDiscovery.discoveredAt), beachId: matchCameraBeach(found, sourceBeaches)?.id ?? "" } : undefined;

  return (
    <AdminShell
      authorized={authorized}
      description="Guarda uma câmara candidata com a praia e a página de origem. Revê a fonte e acrescenta as ligações técnicas quando estiverem disponíveis."
      title="Nova câmara"
    >
      {result?.ok ? (
        <AdminCameraForm beaches={result.beaches} source={source} />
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


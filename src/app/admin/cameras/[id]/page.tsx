import { cameraProviderLink } from "@/domain/cameras/feed";
import Link from "next/link";
import { AdminCameraActions } from "@/components/admin/admin-camera-actions";
import { AdminCameraForm } from "@/components/admin/admin-camera-form";
import { AdminCameraSnapshotTable } from "@/components/admin/admin-camera-snapshot-table";
import { AdminShell } from "@/components/admin/admin-shell";
import { ErrorState } from "@/components/error-state";
import { isAdminServerContextAuthorized } from "@/lib/admin/auth";
import { getAdminBeachOptions } from "@/lib/db/admin";
import { getAdminCameraDetail } from "@/lib/db/cameras";
import { formatRelativeTime } from "@/lib/ui/format";
import { CAMERA_CATALOGUE_LABELS, CAMERA_VISIBILITY_LABELS, CAMERA_PERMISSION_LABELS } from "@/domain/cameras/catalogue";
import { AdminCameraPreview } from "@/components/admin/admin-camera-preview";

export const dynamic = "force-dynamic";

interface AdminCameraDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminCameraDetailPage({
  params
}: AdminCameraDetailPageProps) {
  const authorized = await isAdminServerContextAuthorized({ requireAdmin: true });
  const { id } = await params;
  const result = authorized ? await loadCamera(id) : null;

  return (
    <AdminShell
      authorized={authorized}
      description="Recolha da fonte, revisão e amostras de imagem para preparar uma futura integração de visão."
      title={result?.ok ? result.camera.name : "Câmara"}
    >
      {result?.ok ? (
        <div className="grid gap-6">
          <AdminCameraPreview key={result.camera.id} cameraId={result.camera.id} sourcePageUrl={result.camera.sourcePageUrl} usagePermission={result.camera.usagePermission} observation={result.camera.latestVision} />
          <section className="rounded-lg border border-ocean-100 bg-white p-5 text-sm text-slate-700 shadow-sm">
            <div className="grid gap-2">
              <p><span className="font-medium text-slate-900">Recolha:</span> {CAMERA_CATALOGUE_LABELS[result.camera.catalogueStatus]}</p>
              <p><span className="font-medium text-slate-900">Bandeira:</span> {CAMERA_VISIBILITY_LABELS[result.camera.flagVisibility]}</p>
              <p><span className="font-medium text-slate-900">Utilização:</span> {CAMERA_PERMISSION_LABELS[result.camera.usagePermission]}</p>
              {result.camera.sourcePageUrl && <p><a className="text-ocean-800 underline" href={cameraProviderLink(result.camera.sourcePageUrl)!} target="_blank" rel="noreferrer">Abrir página de origem</a></p>}
              <p>
                <span className="font-medium text-slate-900">Praia:</span>{" "}
                <Link
                  className="text-ocean-800 hover:text-ocean-900"
                  href={`/admin/beaches/${result.camera.beachId}`}
                >
                  {result.camera.beachName}
                </Link>
              </p>
              <p>
                <span className="font-medium text-slate-900">Estado:</span>{" "}
                {result.camera.isActive ? "Ativa" : "Inativa"}
              </p>
              <p>
                <span className="font-medium text-slate-900">
                  Última amostra:
                </span>{" "}
                {formatRelativeTime(result.camera.lastSnapshotAt)}
              </p>
              <p className="break-all">
                <span className="font-medium text-slate-900">Imagem direta:</span>{" "}
                {result.camera.snapshotUrl ?? "Não configurada"}
              </p>
              <p className="break-all">
                <span className="font-medium text-slate-900">Vídeo direto:</span>{" "}
                {result.camera.streamUrl ?? "Não configurada"}
              </p>
            </div>
          </section>
          <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
            <div className="grid gap-6">
              <AdminCameraActions cameraId={result.camera.id} canCapture={result.camera.isActive && Boolean(result.camera.snapshotUrl)} />
              <p className="text-sm leading-6 text-slate-600">Podes carregar uma amostra manual para rever o enquadramento. Para captar pela ligação, configura uma imagem direta e permite a captura. Estas ações não criam reports de bandeira nem executam ML.</p>
              <AdminCameraForm
                beaches={result.beaches}
                camera={result.camera}
              />
            </div>
            <AdminCameraSnapshotTable snapshots={result.camera.snapshots} />
          </div>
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

async function loadCamera(id: string) {
  try {
    const [camera, beaches] = await Promise.all([
      getAdminCameraDetail(id),
      getAdminBeachOptions()
    ]);

    return { ok: true as const, camera, beaches };
  } catch {
    return {
      ok: false as const,
      error:
        "Não foi possível carregar a câmara. Confirma a ligação à base de dados."
    };
  }
}


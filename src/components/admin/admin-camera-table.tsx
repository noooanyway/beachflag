import { cameraProviderLink } from "@/domain/cameras/feed";
import Link from "next/link";
import { formatRelativeTime } from "@/lib/ui/format";
import { CAMERA_CATALOGUE_LABELS, CAMERA_VISIBILITY_LABELS } from "@/domain/cameras/catalogue";

interface AdminCameraListItem {
  id: string;
  beachName: string;
  name: string;
  provider: string | null;
  sourcePageUrl: string | null;
  catalogueStatus: keyof typeof CAMERA_CATALOGUE_LABELS;
  flagVisibility: keyof typeof CAMERA_VISIBILITY_LABELS;
  mode: string;
  isActive: boolean;
  lastSnapshotAt: Date | string | null;
  latestSnapshot: {
    imageUrl: string;
    duplicateDetected: boolean;
    usabilityStatus: string;
  } | null;
}

const MODE_LABELS: Record<string, string> = {
  fixed: "Fixa",
  cyclic: "Cíclica",
  rotating: "Rotativa",
  unknown: "Desconhecida"
};
const USABILITY_LABELS: Record<string, string> = { pending: "Por rever", usable: "Utilizável", unusable: "Não utilizável" };

export function AdminCameraTable({
  cameras
}: {
  cameras: AdminCameraListItem[];
}) {
  return (
    <section className="overflow-x-auto rounded-lg border border-ocean-100 bg-white shadow-sm">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-3">Câmara</th>
            <th className="px-4 py-3">Praia</th>
            <th className="px-4 py-3">Recolha</th>
            <th className="px-4 py-3">Bandeira</th>
            <th className="px-4 py-3">Modo</th>
            <th className="px-4 py-3">Estado</th>
            <th className="px-4 py-3">Última captura</th>
            <th className="px-4 py-3">Amostra</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {cameras.length ? (
            cameras.map((camera) => (
              <tr key={camera.id}>
                <td className="px-4 py-3">
                  <Link
                    className="font-medium text-ocean-800 hover:text-ocean-900"
                    href={`/admin/cameras/${camera.id}`}
                  >
                    {camera.name}
                  </Link>
                  {camera.provider && <p className="mt-1 text-xs text-slate-500">{camera.provider}</p>}
                  {camera.sourcePageUrl && <a className="mt-1 block text-xs text-ocean-800 underline" href={cameraProviderLink(camera.sourcePageUrl)!} target="_blank" rel="noreferrer">Abrir página de origem</a>}
                </td>
                <td className="px-4 py-3">{camera.beachName}</td>
                <td className="px-4 py-3">{CAMERA_CATALOGUE_LABELS[camera.catalogueStatus]}</td>
                <td className="px-4 py-3">{CAMERA_VISIBILITY_LABELS[camera.flagVisibility]}</td>
                <td className="px-4 py-3">
                  {MODE_LABELS[camera.mode] ?? "Desconhecida"}
                </td>
                <td className="px-4 py-3">
                  {camera.isActive ? "Ativa" : "Inativa"}
                </td>
                <td className="px-4 py-3">
                  {formatRelativeTime(camera.lastSnapshotAt)}
                </td>
                <td className="px-4 py-3">
                  {camera.latestSnapshot ? (
                    <a
                      className="text-ocean-800 hover:text-ocean-900"
                      href={camera.latestSnapshot.imageUrl}
                      rel="noreferrer"
                      target="_blank"
                    >
                      {USABILITY_LABELS[camera.latestSnapshot.usabilityStatus] ?? "Por rever"}
                      {camera.latestSnapshot.duplicateDetected ? " · duplicado" : ""}
                    </a>
                  ) : (
                    "Sem amostras"
                  )}
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td className="px-4 py-6 text-slate-600" colSpan={8}>
                Sem câmaras para estes filtros. Regista uma candidata com a praia e a página onde a encontraste.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </section>
  );
}

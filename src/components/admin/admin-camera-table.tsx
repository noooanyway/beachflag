import Link from "next/link";
import { formatRelativeTime } from "@/lib/ui/format";

interface AdminCameraListItem {
  id: string;
  beachName: string;
  name: string;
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

export function AdminCameraTable({
  cameras
}: {
  cameras: AdminCameraListItem[];
}) {
  return (
    <section className="overflow-hidden rounded-lg border border-ocean-100 bg-white shadow-sm">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-3">Câmara</th>
            <th className="px-4 py-3">Praia</th>
            <th className="px-4 py-3">Modo</th>
            <th className="px-4 py-3">Estado</th>
            <th className="px-4 py-3">Última captura</th>
            <th className="px-4 py-3">Snapshot</th>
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
                </td>
                <td className="px-4 py-3">{camera.beachName}</td>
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
                      {camera.latestSnapshot.usabilityStatus}
                      {camera.latestSnapshot.duplicateDetected ? " · duplicado" : ""}
                    </a>
                  ) : (
                    "Sem snapshots"
                  )}
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td className="px-4 py-6 text-slate-600" colSpan={6}>
                Ainda não existem câmaras configuradas.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </section>
  );
}

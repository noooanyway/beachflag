import { BEACH_WATER_CATEGORY_LABELS, type BeachWaterCategory } from "@/domain/beaches/visibility";
import Link from "next/link";
import { FlagStatusBadge } from "@/components/flag-status-badge";
import { formatFlagColor } from "@/lib/ui/format";

interface AdminBeach {
  id: string;
  slug: string;
  name: string;
  municipality: string | null;
  country: string;
  hasLifeguard: boolean;
  waterCategory: BeachWaterCategory;
  status: string;
  currentState: {
    currentColor: string;
    status: string;
  } | null;
}

export function AdminBeachTable({ beaches }: { beaches: AdminBeach[] }) {
  return (
    <section className="overflow-x-auto rounded-lg border border-ocean-100 bg-white shadow-sm">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-3">Praia</th>
            <th className="px-4 py-3">Categoria</th>
            <th className="px-4 py-3">Município</th>
            <th className="px-4 py-3">Estado</th>
            <th className="px-4 py-3">Bandeira</th>
            <th className="px-4 py-3">Nadador-salvador</th>
            <th className="px-4 py-3">Operação</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {beaches.map((beach) => (
            <tr key={beach.id}>
              <td className="px-4 py-3 font-medium text-slate-900">
                {beach.name}
              </td>
              <td className="px-4 py-3 text-slate-600">{BEACH_WATER_CATEGORY_LABELS[beach.waterCategory]}</td>
              <td className="px-4 py-3 text-slate-600">
                {beach.municipality ?? "N/D"}
              </td>
              <td className="px-4 py-3">
                <FlagStatusBadge status={beach.currentState?.status} />
              </td>
              <td className="px-4 py-3">
                {formatFlagColor(beach.currentState?.currentColor)}
              </td>
              <td className="px-4 py-3">
                {beach.hasLifeguard ? "Sim" : "Não"}
              </td>
              <td className="px-4 py-3">
                <Link
                  className="font-medium text-ocean-800 hover:text-ocean-900"
                  href={`/admin/beaches/${beach.slug}`}
                >
                  Abrir
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

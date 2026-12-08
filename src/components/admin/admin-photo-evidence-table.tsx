import Image from "next/image";
import Link from "next/link";
import { AdminPhotoEvidenceActions } from "./admin-photo-evidence-actions";
import {
  formatFlagColor,
  formatRelativeTime,
  formatSourceType
} from "@/lib/ui/format";

interface AdminPhotoEvidence {
  id: string;
  beachName: string;
  beachSlug: string;
  fileUrl: string;
  originalFileName: string;
  fileSizeBytes: number;
  submittedAtServer: Date | string;
  fileLastModifiedAt: Date | string | null;
  distanceToBeachMeters: number | null;
  duplicateDetected: boolean;
  evidenceTrustScore: number;
  validationStatus: string;
  rejectionReason: string | null;
  reportColor: string;
  sourceType: string;
}

export function AdminPhotoEvidenceTable({
  evidence
}: {
  evidence: AdminPhotoEvidence[];
}) {
  return (
    <section className="overflow-hidden rounded-lg border border-ocean-100 bg-white shadow-sm">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-3">Foto</th>
            <th className="px-4 py-3">Praia</th>
            <th className="px-4 py-3">Report</th>
            <th className="px-4 py-3">Evidência</th>
            <th className="px-4 py-3">Metadados</th>
            <th className="px-4 py-3">Ações</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {evidence.map((item) => (
            <tr key={item.id}>
              <td className="px-4 py-3">
                {item.fileUrl ? <a href={item.fileUrl} rel="noreferrer" target="_blank">
                  <Image
                    unoptimized
                    alt={`Evidência fotográfica ${item.originalFileName}`}
                    className="h-16 w-20 rounded-md object-cover"
                    height={64}
                    src={item.fileUrl}
                    width={80}
                  />
                </a> : <span className="text-xs text-slate-500">Imagem indisponível</span>}
              </td>
              <td className="px-4 py-3">
                <Link
                  className="font-medium text-ocean-800"
                  href={`/admin/beaches/${item.beachSlug}`}
                >
                  {item.beachName}
                </Link>
              </td>
              <td className="px-4 py-3">
                {formatFlagColor(item.reportColor)}
                <br />
                <span className="text-xs text-slate-500">
                  {formatSourceType(item.sourceType)}
                </span>
              </td>
              <td className="px-4 py-3">
                <p>{Math.round(item.evidenceTrustScore * 100)}%</p>
                <p className="text-xs text-slate-500">
                  {item.validationStatus}
                  {item.duplicateDetected ? " · duplicado" : ""}
                </p>
                {item.rejectionReason ? (
                  <p className="text-xs text-red-700">{item.rejectionReason}</p>
                ) : null}
              </td>
              <td className="px-4 py-3 text-xs text-slate-600">
                <p>{formatRelativeTime(item.submittedAtServer)}</p>
                <p>
                  Modificação:{" "}
                  {item.fileLastModifiedAt
                    ? formatRelativeTime(item.fileLastModifiedAt)
                    : "N/D"}
                </p>
                <p>
                  Distância:{" "}
                  {typeof item.distanceToBeachMeters === "number"
                    ? `${item.distanceToBeachMeters}m`
                    : "N/D"}
                </p>
                <p>{Math.round(item.fileSizeBytes / 1024)} KB</p>
              </td>
              <td className="px-4 py-3">
                <AdminPhotoEvidenceActions
                  disabled={item.validationStatus === "rejected"}
                  evidenceId={item.id}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

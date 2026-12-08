import Link from "next/link";
import { AdminReportRejection } from "./admin-report-rejection";
import {
  formatFlagColor,
  formatRelativeTime,
  formatSourceType
} from "@/lib/ui/format";

interface AdminReport {
  id: string;
  beachName: string;
  beachSlug: string;
  color: string;
  sourceType: string;
  reportedAt: Date | string;
  rejectedAt?: Date | string | null;
  note?: string;
  score?: number | null;
  metadata?: unknown;
  photoEvidence?: {
    fileUrl: string;
    evidenceTrustScore: number;
    validationStatus: string;
    duplicateDetected: boolean;
  } | null;
}

export function AdminRecentReportsTable({ reports }: { reports: AdminReport[] }) {
  return (
    <section className="overflow-x-auto rounded-lg border border-ocean-100 bg-white shadow-sm">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-3">Praia</th>
            <th className="px-4 py-3">Cor</th>
            <th className="px-4 py-3">Fonte</th>
            <th className="px-4 py-3">Timestamp</th>
            <th className="px-4 py-3">Nota</th>
            <th className="px-4 py-3">Foto</th>
            <th className="px-4 py-3">Score</th>
            <th className="px-4 py-3">Moderação</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {reports.map((report) => (
            <tr key={report.id}>
              <td className="px-4 py-3">
                <Link
                  className="font-medium text-ocean-800 hover:text-ocean-900"
                  href={`/admin/beaches/${report.beachSlug}`}
                >
                  {report.beachName}
                </Link>
              </td>
              <td className="px-4 py-3">{formatFlagColor(report.color)}</td>
              <td className="px-4 py-3">{formatSourceType(report.sourceType)}</td>
              <td className="px-4 py-3">{formatRelativeTime(report.reportedAt)}</td>
              <td className="max-w-xs px-4 py-3 text-slate-600">
                {report.note ?? "Sem nota"}
              </td>
              <td className="px-4 py-3">
                {report.photoEvidence ? (
                  <a
                    className="text-ocean-800 hover:text-ocean-900"
                    href={report.photoEvidence.fileUrl}
                    rel="noreferrer"
                    target="_blank"
                  >
                    {Math.round(report.photoEvidence.evidenceTrustScore * 100)}%
                    · {report.photoEvidence.validationStatus}
                  </a>
                ) : (
                  "Sem foto"
                )}
              </td>
              <td className="px-4 py-3">
                {typeof report.score === "number"
                  ? report.score.toFixed(2)
                  : "N/D"}
              </td>
              <td className="px-4 py-3">
                {report.rejectedAt ? "Rejeitada" : <AdminReportRejection reportId={report.id} />}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

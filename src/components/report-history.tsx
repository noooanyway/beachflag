import Image from "next/image";
import { EmptyState } from "./empty-state";
import {
  formatFlagColor,
  formatObservationOrigin,
  formatRelativeTime,
  formatSourceType
} from "@/lib/ui/format";
import type { PublicReport } from "@/lib/ui/types";

interface ReportHistoryProps {
  reports: PublicReport[];
}

export function ReportHistory({ reports }: ReportHistoryProps) {
  if (reports.length === 0) {
    return (
      <EmptyState
        description="Sê a primeira pessoa a registar uma observação recente para esta praia."
        title="Sem histórico recente"
      />
    );
  }

  return (
    <section className="rounded-lg border border-ocean-100 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-ocean-900">
        Histórico recente
      </h2>
      <ol className="mt-4 divide-y divide-slate-100">
        {reports.map((report) => (
          <li className="py-4 first:pt-0 last:pb-0" key={report.id}>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="font-medium text-slate-900">
                  {formatFlagColor(report.color)}
                </p>
                <p className="mt-1 text-sm text-slate-600">
                  {formatSourceType(report.sourceType)} ·{" "}
                  {formatObservationOrigin(report.sourceType)}
                </p>
                {report.note ? (
                  <p className="mt-2 text-sm leading-6 text-slate-700">
                    {report.note}
                  </p>
                ) : null}
                {report.photoEvidence ? (
                  <p className="mt-2 text-xs text-slate-500">
                    Foto associada · score de evidência{" "}
                    {Math.round(report.photoEvidence.evidenceTrustScore * 100)}%
                  </p>
                ) : null}
              </div>
              {report.photoEvidence ? (
                <a
                  className="block overflow-hidden rounded-md border border-slate-200"
                  href={report.photoEvidence.fileUrl}
                  rel="noreferrer"
                  target="_blank"
                >
                  <Image
                    alt="Evidência fotográfica do report"
                    className="h-20 w-24 object-cover"
                    height={80}
                    src={report.photoEvidence.fileUrl}
                    width={96}
                  />
                </a>
              ) : null}
              <p className="text-sm text-slate-500">
                {formatRelativeTime(report.reportedAt)}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

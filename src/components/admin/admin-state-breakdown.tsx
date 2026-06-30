import { FlagStatusBadge } from "@/components/flag-status-badge";
import { ConfidenceBadge } from "@/components/confidence-badge";
import {
  formatFlagColor,
  formatReportCount,
  formatSourceType
} from "@/lib/ui/format";
import type { PublicFlagState } from "@/lib/ui/types";

interface AdminStateBreakdownProps {
  state: PublicFlagState | null;
  reason: string;
}

export function AdminStateBreakdown({ state, reason }: AdminStateBreakdownProps) {
  return (
    <section className="rounded-lg border border-ocean-100 bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-ocean-900">
            Detalhes do cálculo
          </h2>
          <p className="mt-1 text-sm text-slate-600">{reason}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ConfidenceBadge
            confidenceScore={state?.confidenceScore}
            status={state?.status}
          />
          <FlagStatusBadge status={state?.status} />
        </div>
      </div>

      <dl className="mt-5 grid gap-4 sm:grid-cols-3">
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Cor calculada
          </dt>
          <dd className="mt-1 text-sm text-slate-900">
            {formatFlagColor(state?.currentColor)}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Reports usados
          </dt>
          <dd className="mt-1 text-sm text-slate-900">
            {formatReportCount(state?.calculatedFromReportCount)}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Confiança numérica
          </dt>
          <dd className="mt-1 text-sm text-slate-900">
            {Math.round((state?.confidenceScore ?? 0) * 100)}%
          </dd>
        </div>
      </dl>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Scores por cor
          </h3>
          <div className="mt-3 overflow-hidden rounded-md border border-slate-200">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3 py-2">Cor</th>
                  <th className="px-3 py-2">Score</th>
                  <th className="px-3 py-2">Reports</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(state?.scoresByColor ?? []).map((score) => (
                  <tr key={score.color}>
                    <td className="px-3 py-2">{formatFlagColor(score.color)}</td>
                    <td className="px-3 py-2">{score.score.toFixed(2)}</td>
                    <td className="px-3 py-2">{score.reportCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Top source types
          </h3>
          <ul className="mt-3 grid gap-2">
            {(state?.leadingSourceSummary ?? []).map((source) => (
              <li
                className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-2 text-sm"
                key={source.sourceType}
              >
                <span>{formatSourceType(source.sourceType)}</span>
                <span className="font-semibold text-slate-900">
                  {source.count}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

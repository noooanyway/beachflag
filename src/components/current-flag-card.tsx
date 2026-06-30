import { ConfidenceBadge } from "./confidence-badge";
import { FlagStatusBadge } from "./flag-status-badge";
import {
  formatFlagColor,
  formatReportCount,
  formatRelativeTime,
  formatSourceType
} from "@/lib/ui/format";
import type { PublicFlagState } from "@/lib/ui/types";

interface CurrentFlagCardProps {
  state: PublicFlagState | null;
}

export function CurrentFlagCard({ state }: CurrentFlagCardProps) {
  const color = state?.currentColor ?? "unknown";

  return (
    <section className="rounded-lg border border-ocean-100 bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">Bandeira atual</p>
          <div className="mt-3 flex items-center gap-3">
            <span
              aria-hidden="true"
              className={`h-10 w-10 rounded-md border ${getFlagSwatchClass(
                color
              )}`}
            />
            <h2 className="text-3xl font-bold text-ocean-900">
              {formatFlagColor(color)}
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <ConfidenceBadge
            confidenceScore={state?.confidenceScore}
            status={state?.status}
          />
          <FlagStatusBadge status={state?.status} />
        </div>
      </div>

      <dl className="mt-6 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-4">
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Confiança
          </dt>
          <dd className="mt-1 text-sm text-slate-900">
            {state ? Math.round(state.confidenceScore * 100) : 0}%
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Estado
          </dt>
          <dd className="mt-1 text-sm text-slate-900">
            <FlagStatusBadge status={state?.status} />
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Atualização
          </dt>
          <dd className="mt-1 text-sm text-slate-900">
            {formatRelativeTime(state?.calculatedAt)}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Observações
          </dt>
          <dd className="mt-1 text-sm text-slate-900">
            {formatReportCount(state?.calculatedFromReportCount)}
          </dd>
        </div>
      </dl>

      {state?.leadingSourceSummary?.length ? (
        <div className="mt-5 border-t border-slate-100 pt-4">
          <h3 className="text-sm font-semibold text-slate-900">
            Resumo das fontes
          </h3>
          <ul className="mt-2 flex flex-wrap gap-2">
            {state.leadingSourceSummary.map((source) => (
              <li
                className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700"
                key={source.sourceType}
              >
                {formatSourceType(source.sourceType)}: {source.count}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

function getFlagSwatchClass(color: string): string {
  const colors: Record<string, string> = {
    green: "border-emerald-700 bg-emerald-500",
    yellow: "border-yellow-600 bg-yellow-300",
    red: "border-red-700 bg-red-500",
    checkered:
      "border-slate-700 bg-[linear-gradient(45deg,#111_25%,#fff_25%,#fff_50%,#111_50%,#111_75%,#fff_75%)] bg-[length:16px_16px]",
    blue: "border-blue-700 bg-blue-500",
    no_flag_visible: "border-slate-300 bg-slate-100",
    unknown: "border-slate-300 bg-white"
  };

  return colors[color] ?? colors.unknown;
}

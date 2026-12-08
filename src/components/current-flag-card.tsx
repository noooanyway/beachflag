import { ConfidenceBadge } from "./confidence-badge";
import { FlagStatusBadge } from "./flag-status-badge";
import { formatFlagColor, formatRelativeTime, formatSourceType } from "@/lib/ui/format";
import type { PublicFlagState } from "@/lib/ui/types";

const flagSwatches: Record<string, string> = {
  green: "border-emerald-700 bg-emerald-500",
  yellow: "border-yellow-600 bg-yellow-300",
  red: "border-red-700 bg-red-500",
  checkered:
    "border-slate-700 bg-[linear-gradient(45deg,#111_25%,#fff_25%,#fff_50%,#111_50%,#111_75%,#fff_75%)] bg-[length:16px_16px]",
  blue: "border-blue-700 bg-blue-500",
  no_flag_visible: "border-slate-300 bg-slate-100"
};

export function CurrentFlagCard({ state }: { state: PublicFlagState | null }) {
  const color = state?.currentColor ?? "unknown";
  const hasRecentData = state && state.status !== "stale" && state.status !== "no_data";
  const swatch = flagSwatches[color];
  return (
    <section className="rounded-lg border border-ocean-100 bg-white p-5 shadow-sm">
      <p className="text-sm font-medium text-slate-600">Bandeira atual</p>
      <div className="mt-2 flex items-center gap-3">
        {hasRecentData && swatch && (
          <span aria-hidden="true" className={`h-8 w-8 shrink-0 rounded-md border ${swatch}`} />
        )}
        <h2 className="text-2xl font-bold text-ocean-900">
          {hasRecentData ? formatFlagColor(color) : "Sem dados recentes"}
        </h2>
      </div>
      {hasRecentData ? (
        <>
          <p className="mt-2 text-sm text-slate-600">
            {formatRelativeTime(state.observedAt)}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-slate-600">Confiança</span>
            <ConfidenceBadge confidenceScore={state.confidenceScore} status={state.status} />
            {state.status !== "candidate" && state.status !== "conflict" && (
              <span className="font-medium text-slate-800">{Math.round(state.confidenceScore * 100)}%</span>
            )}
            <FlagStatusBadge status={state.status} />
          </div>
          {state.explanation?.[0] && (
            <p className="mt-3 text-sm leading-6 text-slate-600">{state.explanation[0]}</p>
          )}
        </>
      ) : state?.lastObservedColor && (
        <p className="mt-2 text-sm text-slate-600">
          Última observação: {formatFlagColor(state.lastObservedColor)} ·{" "}
          {formatRelativeTime(state.lastObservedAt)}
        </p>
      )}

      {hasRecentData && state.leadingSourceSummary.length > 0 && (
        <details className="mt-3 text-sm text-slate-700">
          <summary className="cursor-pointer font-medium">Fontes da observação</summary>
          <ul className="mt-2 flex flex-wrap gap-2">
            {state.leadingSourceSummary.map((source) => (
              <li className="rounded-full bg-slate-100 px-2.5 py-1 text-xs" key={source.sourceType}>
                {formatSourceType(source.sourceType)}: {source.count}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

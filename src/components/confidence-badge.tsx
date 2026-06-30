import type { FlagStateStatus } from "@/domain/flags";
import { formatConfidence } from "@/lib/ui/format";

interface ConfidenceBadgeProps {
  confidenceScore?: number | null;
  status?: FlagStateStatus | string | null;
}

export function ConfidenceBadge({
  confidenceScore,
  status
}: ConfidenceBadgeProps) {
  const label = formatConfidence(confidenceScore, status);
  const tone = getTone(label);

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${tone}`}
    >
      {label}
    </span>
  );
}

function getTone(label: string): string {
  if (label === "Alta") {
    return "border-emerald-200 bg-emerald-50 text-emerald-800";
  }

  if (label === "Média" || label === "A confirmar") {
    return "border-sky-200 bg-sky-50 text-sky-800";
  }

  if (label === "Conflito") {
    return "border-rose-200 bg-rose-50 text-rose-800";
  }

  return "border-slate-200 bg-slate-50 text-slate-700";
}

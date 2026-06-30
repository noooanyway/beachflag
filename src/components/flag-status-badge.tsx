import type { FlagStateStatus } from "@/domain/flags";
import { formatFlagStateStatus } from "@/lib/ui/format";

interface FlagStatusBadgeProps {
  status?: FlagStateStatus | string | null;
}

export function FlagStatusBadge({ status }: FlagStatusBadgeProps) {
  const label = formatFlagStateStatus(status);

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${getTone(
        status
      )}`}
    >
      {label}
    </span>
  );
}

function getTone(status?: FlagStateStatus | string | null): string {
  if (status === "confirmed" || status === "manually_overridden") {
    return "border-emerald-200 bg-emerald-50 text-emerald-800";
  }

  if (status === "candidate" || status === "low_confidence") {
    return "border-amber-200 bg-amber-50 text-amber-900";
  }

  if (status === "conflict") {
    return "border-rose-200 bg-rose-50 text-rose-800";
  }

  return "border-slate-200 bg-slate-50 text-slate-700";
}

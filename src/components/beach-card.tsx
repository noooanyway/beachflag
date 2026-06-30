import Link from "next/link";
import { ConfidenceBadge } from "./confidence-badge";
import { FlagStatusBadge } from "./flag-status-badge";
import { formatFlagColor, formatRelativeTime } from "@/lib/ui/format";

interface BeachCardProps {
  beach: {
    id: string;
    name: string;
    slug: string;
    municipality: string | null;
    country: string;
    currentState: {
      currentColor: string;
      confidenceScore: number;
      status: string;
      calculatedAt: Date | string | null;
    } | null;
  };
}

export function BeachCard({ beach }: BeachCardProps) {
  return (
    <Link
      className="block rounded-lg border border-ocean-100 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-ocean-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-ocean-500"
      href={`/beaches/${beach.slug}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ocean-900">
            {beach.name}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {[beach.municipality, beach.country].filter(Boolean).join(", ")}
          </p>
        </div>
        <FlagStatusBadge status={beach.currentState?.status} />
      </div>

      <div className="mt-5 grid gap-3 text-sm">
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500">Bandeira atual</span>
          <span className="font-medium text-slate-900">
            {formatFlagColor(beach.currentState?.currentColor)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500">Confiança</span>
          <ConfidenceBadge
            confidenceScore={beach.currentState?.confidenceScore}
            status={beach.currentState?.status}
          />
        </div>
        <p className="text-xs text-slate-500">
          {formatRelativeTime(beach.currentState?.calculatedAt)}
        </p>
      </div>
    </Link>
  );
}

import { formatDistance } from "@/lib/geo/distance";

export function DistanceBadge({ meters }: { meters: number | null | undefined }) {
  if (typeof meters !== "number") {
    return null;
  }

  return (
    <span className="inline-flex items-center rounded-full bg-ocean-50 px-2.5 py-1 text-xs font-semibold text-ocean-800">
      {formatDistance(meters)}
    </span>
  );
}

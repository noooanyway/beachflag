"use client";

import type { BeachSortMode } from "@/lib/ui/beachFilters";

interface BeachSortControlsProps {
  sortBy: BeachSortMode;
  hasLocation: boolean;
  onSortChange: (sortBy: BeachSortMode) => void;
}

export function BeachSortControls({
  sortBy,
  hasLocation,
  onSortChange
}: BeachSortControlsProps) {
  return (
    <div className="flex flex-wrap gap-2">
      <SortButton
        active={sortBy === "name"}
        label="Ordenar por nome"
        onClick={() => onSortChange("name")}
      />
      <SortButton
        active={sortBy === "distance"}
        disabled={!hasLocation}
        label="Ordenar por distância"
        onClick={() => onSortChange("distance")}
      />
      <SortButton
        active={sortBy === "recent"}
        label="Atualização recente"
        onClick={() => onSortChange("recent")}
      />
    </div>
  );
}

function SortButton({
  active,
  disabled,
  label,
  onClick
}: {
  active: boolean;
  disabled?: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      className={`h-10 rounded-md border px-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400 ${
        active
          ? "border-ocean-700 bg-ocean-700 text-white"
          : "border-ocean-100 bg-white text-ocean-800 hover:border-ocean-300"
      }`}
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      {label}
    </button>
  );
}

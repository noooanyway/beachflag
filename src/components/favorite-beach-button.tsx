"use client";

interface FavoriteBeachButtonProps {
  isFavorite: boolean;
  onToggle: () => void;
}

export function FavoriteBeachButton({
  isFavorite,
  onToggle
}: FavoriteBeachButtonProps) {
  return (
    <button
      aria-pressed={isFavorite}
      className="h-9 rounded-md border border-ocean-100 bg-white px-3 text-sm font-semibold text-ocean-800 transition hover:border-ocean-300 hover:bg-ocean-50"
      onClick={(event) => {
        event.preventDefault();
        onToggle();
      }}
      type="button"
    >
      {isFavorite ? "Remover dos favoritos" : "Adicionar aos favoritos"}
    </button>
  );
}

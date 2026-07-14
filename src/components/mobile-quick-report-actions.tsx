"use client";

interface MobileQuickReportActionsProps {
  canConfirmCurrentColor: boolean;
  isSubmitting: boolean;
  onConfirmCurrentColor: () => void;
}

export function MobileQuickReportActions({
  canConfirmCurrentColor,
  isSubmitting,
  onConfirmCurrentColor
}: MobileQuickReportActionsProps) {
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      <button
        className="h-12 rounded-md bg-emerald-700 px-4 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-slate-300"
        disabled={!canConfirmCurrentColor || isSubmitting}
        onClick={onConfirmCurrentColor}
        type="button"
      >
        Confirmar bandeira atual
      </button>
      <a
        className="flex h-12 items-center justify-center rounded-md border border-ocean-200 px-4 text-sm font-semibold text-ocean-800"
        href="#reportar-mudanca"
      >
        Reportar mudança
      </a>
      <a
        className="flex h-12 items-center justify-center rounded-md border border-ocean-200 px-4 text-sm font-semibold text-ocean-800"
        href="#foto-bandeira"
      >
        Adicionar foto
      </a>
    </div>
  );
}

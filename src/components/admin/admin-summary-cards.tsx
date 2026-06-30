interface AdminSummaryCardsProps {
  summary: {
    totalBeaches: number;
    confirmed: number;
    conflict: number;
    noDataOrStale: number;
    recentReports: number;
  };
}

export function AdminSummaryCards({ summary }: AdminSummaryCardsProps) {
  const cards = [
    ["Total de praias", summary.totalBeaches],
    ["Praias confirmadas", summary.confirmed],
    ["Praias em conflito", summary.conflict],
    ["Sem dados/stale", summary.noDataOrStale],
    ["Reports recentes", summary.recentReports]
  ] as const;

  return (
    <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
      {cards.map(([label, value]) => (
        <article
          className="rounded-lg border border-ocean-100 bg-white p-4 shadow-sm"
          key={label}
        >
          <p className="text-sm text-slate-500">{label}</p>
          <p className="mt-2 text-3xl font-bold text-ocean-900">{value}</p>
        </article>
      ))}
    </section>
  );
}

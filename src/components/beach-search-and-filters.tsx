"use client";

interface BeachSearchAndFiltersProps {
  query: string;
  municipality: string;
  status: string;
  municipalities: string[];
  statuses: Array<{ value: string; label: string }>;
  onQueryChange: (query: string) => void;
  onMunicipalityChange: (municipality: string) => void;
  onStatusChange: (status: string) => void;
}

export function BeachSearchAndFilters({
  query,
  municipality,
  status,
  municipalities,
  statuses,
  onQueryChange,
  onMunicipalityChange,
  onStatusChange
}: BeachSearchAndFiltersProps) {
  return (
    <section className="grid gap-3 rounded-lg border border-ocean-100 bg-white p-4 shadow-sm md:grid-cols-[1.2fr_0.9fr_0.9fr]">
      <label className="grid gap-2 text-sm font-medium text-slate-800">
        Pesquisar praia
        <input
          className="h-11 rounded-md border border-slate-300 px-3 text-slate-900 outline-none focus:border-ocean-500 focus:ring-2 focus:ring-ocean-100"
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="Nome da praia ou município"
          value={query}
        />
      </label>
      <label className="grid gap-2 text-sm font-medium text-slate-800">
        Município
        <select
          className="h-11 rounded-md border border-slate-300 bg-white px-3 text-slate-900 outline-none focus:border-ocean-500 focus:ring-2 focus:ring-ocean-100"
          onChange={(event) => onMunicipalityChange(event.target.value)}
          value={municipality}
        >
          <option value="all">Todos os municípios</option>
          {municipalities.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-2 text-sm font-medium text-slate-800">
        Estado
        <select
          className="h-11 rounded-md border border-slate-300 bg-white px-3 text-slate-900 outline-none focus:border-ocean-500 focus:ring-2 focus:ring-ocean-100"
          onChange={(event) => onStatusChange(event.target.value)}
          value={status}
        >
          <option value="all">Todos os estados</option>
          {statuses.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      </label>
    </section>
  );
}

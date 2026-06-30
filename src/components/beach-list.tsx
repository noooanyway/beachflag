import { BeachCard } from "./beach-card";
import { EmptyState } from "./empty-state";

interface BeachListProps {
  beaches: Array<{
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
  }>;
}

export function BeachList({ beaches }: BeachListProps) {
  if (beaches.length === 0) {
    return (
      <EmptyState
        description="Corre o seed de desenvolvimento para criar as praias portuguesas iniciais."
        title="Ainda não há praias"
      />
    );
  }

  return (
    <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {beaches.map((beach) => (
        <BeachCard beach={beach} key={beach.id} />
      ))}
    </section>
  );
}

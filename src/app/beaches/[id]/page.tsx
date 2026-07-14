import Link from "next/link";
import { PublicAuthNav } from "@/components/auth/public-auth-nav";
import { BeachDetailClient } from "@/components/beach-detail-client";
import { ErrorState } from "@/components/error-state";
import { SafetyDisclaimer } from "@/components/safety-disclaimer";
import { getBeachDetail, resolveBeachId } from "@/lib/db/beaches";
import { getOrCalculateBeachState } from "@/lib/db/flag-state";
import { listRecentReports } from "@/lib/db/reports";
import {
  serializePublicReports,
  serializePublicState
} from "@/lib/ui/serialization";

export const dynamic = "force-dynamic";

interface BeachPageProps {
  params: Promise<{
    id: string;
  }>;
}

export default async function BeachPage({ params }: BeachPageProps) {
  const { id } = await params;
  const result = await loadBeachPageData(id);

  if (!result.ok) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-6 px-6 py-8 sm:px-8 lg:px-10">
        <PublicAuthNav />
        <Link className="text-sm font-medium text-ocean-700" href="/">
          Voltar às praias
        </Link>
        <ErrorState description={result.error} />
        <SafetyDisclaimer />
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-8 px-6 py-8 sm:px-8 lg:px-10">
      <PublicAuthNav />
      <Link className="text-sm font-medium text-ocean-700" href="/">
        Voltar às praias
      </Link>

      <header className="grid gap-5 border-b border-ocean-100 pb-6 lg:grid-cols-[1fr_0.85fr] lg:items-end">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-ocean-700">
            Praia
          </p>
          <h1 className="mt-3 text-4xl font-bold text-ocean-900">
            {result.beach.name}
          </h1>
          <p className="mt-3 text-base text-slate-600">
            {[result.beach.municipality, result.beach.country]
              .filter(Boolean)
              .join(", ")}
          </p>
        </div>
        <SafetyDisclaimer />
      </header>

      <BeachDetailClient
        beach={{
          id: result.beach.id,
          name: result.beach.name,
          latitude: result.beach.latitude,
          longitude: result.beach.longitude
        }}
        beachId={result.beach.id}
        initialReports={result.reports}
        initialState={result.state}
      />
    </main>
  );
}

async function loadBeachPageData(id: string) {
  try {
    const beachId = await resolveBeachId(id);
    const [beach, state, reports] = await Promise.all([
      getBeachDetail(id),
      getOrCalculateBeachState(beachId),
      listRecentReports(beachId, 50)
    ]);

    return {
      ok: true as const,
      beach,
      state: serializePublicState(state),
      reports: serializePublicReports(reports)
    };
  } catch {
    return {
      ok: false as const,
      error:
        "Não foi possível carregar esta praia. Confirma que a base de dados está disponível e que a praia existe."
    };
  }
}

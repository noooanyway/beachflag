import { BeachExplorer } from "@/components/beach-explorer";
import { PublicAuthNav } from "@/components/auth/public-auth-nav";
import { ErrorState } from "@/components/error-state";
import { SafetyDisclaimer } from "@/components/safety-disclaimer";
import { listBeaches } from "@/lib/db/beaches";
import { serializePublicState } from "@/lib/ui/serialization";

export const dynamic = "force-dynamic";

export default async function Home() {
  const result = await loadBeaches();

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-8 px-6 py-8 sm:px-8 lg:px-10">
      <PublicAuthNav />
      <header className="grid gap-6 border-b border-ocean-100 pb-8 lg:grid-cols-[1.3fr_0.7fr] lg:items-end">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-ocean-700">
            BeachFlag
          </p>
          <h1 className="mt-4 max-w-3xl text-4xl font-bold leading-tight text-ocean-900 sm:text-5xl">
            Bandeiras de praia colaborativas, com confiança calculada.
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-700">
            Consulta a Bandeira atual, confirma observações recentes e ajuda a
            manter informação útil para outras pessoas na praia.
          </p>
        </div>
        <SafetyDisclaimer />
      </header>

      <section className="grid gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-ocean-900">Praias</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Praias do litoral e de estuário. Escolhe uma praia para ver o estado atual, a confiança e o histórico recente.
          </p>
        </div>

        {result.ok ? (
          <BeachExplorer beaches={result.beaches} />
        ) : (
          <ErrorState description={result.error} />
        )}
      </section>
    </main>
  );
}

async function loadBeaches() {
  try {
    return {
      ok: true as const,
      beaches: (await listBeaches()).map((beach) => ({
        ...beach,
        currentState: serializePublicState(beach.currentState)
      }))
    };
  } catch {
    return {
      ok: false as const,
      error:
        "Confirma que o PostgreSQL está ativo, que o ficheiro .env está configurado e que as migrations/seed foram corridas."
    };
  }
}

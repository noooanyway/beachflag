const seedBeaches = [
  "Carcavelos",
  "Costa da Caparica",
  "Guincho",
  "Nazaré",
  "Matosinhos"
];

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-10 px-6 py-10 sm:px-8 lg:px-10">
      <section className="grid gap-6 py-8 md:grid-cols-[1.4fr_0.8fr] md:items-end">
        <div className="space-y-5">
          <p className="text-sm font-semibold uppercase tracking-wide text-ocean-700">
            BeachFlag
          </p>
          <h1 className="max-w-3xl text-4xl font-bold leading-tight text-ocean-900 sm:text-5xl">
            Bandeiras de praia colaborativas, com confiança calculada.
          </h1>
          <p className="max-w-2xl text-lg leading-8 text-slate-700">
            A base técnica da aplicação está pronta para reportar, validar e
            apresentar a bandeira atual de cada praia em Portugal.
          </p>
        </div>

        <aside className="rounded-lg border border-ocean-100 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-ocean-900">
            Estado inicial
          </h2>
          <dl className="mt-4 grid gap-3 text-sm">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate-600">Bandeira atual</dt>
              <dd className="font-medium text-slate-900">Sem dados</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate-600">Confiança</dt>
              <dd className="font-medium text-slate-900">A confirmar</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate-600">Atualização</dt>
              <dd className="font-medium text-slate-900">
                Sem dados recentes
              </dd>
            </div>
          </dl>
        </aside>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {seedBeaches.map((beach) => (
          <article
            className="rounded-lg border border-ocean-100 bg-white p-4 shadow-sm"
            key={beach}
          >
            <h2 className="text-base font-semibold text-ocean-900">{beach}</h2>
            <p className="mt-2 text-sm text-slate-600">
              Praia preparada para seed de desenvolvimento.
            </p>
          </article>
        ))}
      </section>

      <section className="rounded-lg border border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-950">
        Esta plataforma é colaborativa e pode conter informação imprecisa ou
        desatualizada. Não substitui a sinalização oficial na praia,
        nadadores-salvadores, autoridades locais ou quaisquer instruções de
        segurança no local.
      </section>
    </main>
  );
}

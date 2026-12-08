import Link from "next/link";
import { AccountActionForm } from "@/components/auth/account-action-form";
import { PublicAuthNav } from "@/components/auth/public-auth-nav";
import {
  formatUserRole,
  formatUserStatus,
  formatVerifiedType,
  isVerifiedSourceRole
} from "@/domain/auth/roles";
import { getCurrentSessionFromServerContext } from "@/lib/admin/auth";
import { getUserContributionSummary } from "@/lib/db/reputation";
import { formatFlagColor, formatRelativeTime } from "@/lib/ui/format";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const session = await getCurrentSessionFromServerContext();

  if (!session) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-8 px-6 py-8">
        <PublicAuthNav />
        <section className="rounded-lg border border-ocean-100 bg-white p-6 shadow-sm">
          <h1 className="text-2xl font-bold text-ocean-900">A minha conta</h1>
          <p className="mt-2 text-sm text-slate-600">
            Inicia sessão para veres a tua conta.
          </p>
          <Link
            className="mt-5 inline-flex h-10 items-center rounded-md bg-ocean-700 px-4 text-sm font-semibold text-white"
            href="/login"
          >
            Entrar
          </Link>
        </section>
      </main>
    );
  }
  const contributionSummary = await getUserContributionSummary(session.user.id);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-8 px-6 py-8">
      <PublicAuthNav />
      <section className="rounded-lg border border-ocean-100 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-ocean-900">A minha conta</h1>
        <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-2">
          <Info label="Nome" value={session.user.name ?? "Sem nome"} />
          <Info label="Email" value={session.user.email ?? "Sem email"} />
          <Info label="Role" value={formatUserRole(session.user.role)} />
          <Info label="Estado" value={formatUserStatus(session.user.status)} />
          <Info
            label="Reputação"
            value={session.user.reputationScore.toFixed(0)}
          />
          <Info
            label="Total de reports"
            value={String(contributionSummary.totalReports)}
          />
          <Info
            label="Fonte verificada"
            value={
              isVerifiedSourceRole(session.user.role)
                ? formatVerifiedType(session.user.verifiedType)
                : "Não"
            }
          />
        </dl>
        <section className="mt-6 rounded-md border border-slate-200 p-4">
          <h2 className="font-semibold text-ocean-900">Segurança da conta</h2>
          <p className="mt-2 text-sm text-slate-600">{session.user.emailVerified ? "Email confirmado." : "O teu email ainda não está confirmado."}</p>
          {!session.user.emailVerified && <AccountActionForm action="request-verification" />}
          <Link className="mt-4 inline-block text-sm font-semibold text-ocean-800" href="/forgot-password">Alterar password por email</Link>
          <AccountActionForm action="logout-all" />
        </section>
        <p className="mt-6 rounded-md bg-ocean-50 px-3 py-2 text-sm leading-6 text-ocean-950">
          O teu papel define o peso das tuas observações. Utilizadores
          confiáveis e fontes verificadas têm maior peso no motor de confiança.
        </p>
        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          <section>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-ocean-900">
                Histórico de contribuições
              </h2>
              <Link className="text-sm font-semibold text-ocean-800" href="/account/reports">
                Ver tudo
              </Link>
            </div>
            <ul className="mt-3 grid gap-2 text-sm">
              {contributionSummary.recentReports.length ? (
                contributionSummary.recentReports.map((report) => (
                  <li className="rounded-md bg-slate-50 px-3 py-2" key={report.id}>
                    {report.beachName} · {formatFlagColor(report.color)} ·{" "}
                    {formatRelativeTime(report.reportedAt)}
                  </li>
                ))
              ) : (
                <li className="text-slate-600">Ainda não submeteste reports.</li>
              )}
            </ul>
          </section>
          <section>
            <h2 className="text-lg font-semibold text-ocean-900">
              Pontos de reputação
            </h2>
            <ul className="mt-3 grid gap-2 text-sm">
              {contributionSummary.reputationEvents.length ? (
                contributionSummary.reputationEvents.map((event) => (
                  <li className="rounded-md bg-slate-50 px-3 py-2" key={event.id}>
                    {event.reason} · {event.points > 0 ? "+" : ""}
                    {event.points}
                  </li>
                ))
              ) : (
                <li className="text-slate-600">
                  Ainda não existem eventos de reputação.
                </li>
              )}
            </ul>
          </section>
        </div>
      </section>
    </main>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </dt>
      <dd className="mt-1 font-medium text-slate-900">{value}</dd>
    </div>
  );
}

import Link from "next/link";
import { PublicAuthNav } from "@/components/auth/public-auth-nav";
import {
  formatUserRole,
  formatUserStatus,
  formatVerifiedType,
  isVerifiedSourceRole
} from "@/domain/auth/roles";
import { getCurrentSessionFromServerContext } from "@/lib/admin/auth";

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
            label="Fonte verificada"
            value={
              isVerifiedSourceRole(session.user.role)
                ? formatVerifiedType(session.user.verifiedType)
                : "Não"
            }
          />
        </dl>
        <p className="mt-6 rounded-md bg-ocean-50 px-3 py-2 text-sm leading-6 text-ocean-950">
          O teu papel define o peso das tuas observações. Utilizadores
          confiáveis e fontes verificadas têm maior peso no motor de confiança.
        </p>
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

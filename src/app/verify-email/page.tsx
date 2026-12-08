import { AccountActionForm } from "@/components/auth/account-action-form";
import { PublicAuthNav } from "@/components/auth/public-auth-nav";
export const metadata = { referrer: "no-referrer" as const };
export default function VerifyEmailPage() {
  return <main className="mx-auto grid max-w-xl gap-8 px-6 py-8"><PublicAuthNav />
    <section className="rounded-lg border bg-white p-6"><h1 className="text-2xl font-bold text-ocean-900">Confirmar email</h1>
      <p className="mt-3 text-sm text-slate-600">Confirma que este endereço de email te pertence. Isto não verifica a tua identidade como nadador-salvador ou entidade.</p>
      <AccountActionForm action="verify-email" />
    </section></main>;
}

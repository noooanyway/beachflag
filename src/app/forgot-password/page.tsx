import { AccountActionForm } from "@/components/auth/account-action-form";
import { PublicAuthNav } from "@/components/auth/public-auth-nav";
export default function ForgotPasswordPage() {
  return <main className="mx-auto grid max-w-xl gap-8 px-6 py-8"><PublicAuthNav />
    <section className="rounded-lg border bg-white p-6"><h1 className="text-2xl font-bold text-ocean-900">Recuperar password</h1>
      <p className="mt-3 text-sm text-slate-600">Introduz o email da tua conta para receberes uma ligação de recuperação.</p>
      <AccountActionForm action="forgot-password" />
    </section></main>;
}

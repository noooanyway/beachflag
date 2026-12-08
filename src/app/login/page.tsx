import Link from "next/link";
import { AuthForm } from "@/components/auth/auth-form";
import { PublicAuthNav } from "@/components/auth/public-auth-nav";

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-8 px-6 py-8">
      <PublicAuthNav />
      <section className="rounded-lg border border-ocean-100 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-ocean-900">Entrar</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Entra para associar reports à tua conta e usar permissões de fonte
          verificada quando atribuídas.
        </p>
        <div className="mt-6">
          <AuthForm mode="login" />
          <Link className="mt-4 inline-block text-sm font-semibold text-ocean-800" href="/forgot-password">Esqueci-me da password</Link>
        </div>
        <p className="mt-4 text-sm text-slate-600">
          Ainda não tens conta?{" "}
          <Link className="font-semibold text-ocean-800" href="/register">
            Criar conta
          </Link>
        </p>
      </section>
    </main>
  );
}

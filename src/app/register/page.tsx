import Link from "next/link";
import { AuthForm } from "@/components/auth/auth-form";
import { PublicAuthNav } from "@/components/auth/public-auth-nav";

export default function RegisterPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-8 px-6 py-8">
      <PublicAuthNav />
      <section className="rounded-lg border border-ocean-100 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-ocean-900">Criar conta</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          O registo cria uma conta de utilizador normal. Um admin pode promover
          a conta para utilizador confiável ou fonte verificada.
        </p>
        <div className="mt-6">
          <AuthForm mode="register" />
        </div>
        <p className="mt-4 text-sm text-slate-600">
          Já tens conta?{" "}
          <Link className="font-semibold text-ocean-800" href="/login">
            Entrar
          </Link>
        </p>
      </section>
    </main>
  );
}

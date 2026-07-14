import Link from "next/link";

export function AdminLoginForm() {
  return (
    <section className="mx-auto mt-12 w-full max-w-md rounded-lg border border-ocean-100 bg-white p-6 shadow-sm">
      <h1 className="text-2xl font-bold text-ocean-900">Sem permissão</h1>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        Inicia sessão com uma conta de administrador ou moderador para aceder
        ao painel.
      </p>
      <Link
        className="mt-5 inline-flex h-11 items-center rounded-md bg-ocean-700 px-4 text-sm font-semibold text-white"
        href="/login"
      >
        Entrar
      </Link>
    </section>
  );
}

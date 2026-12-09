import { AdminLoginForm } from "./admin-login-form";
import { AdminNav } from "./admin-nav";
import { headers } from "next/headers";
import { localAdminEnabled } from "@/domain/auth/local-admin";

interface AdminShellProps {
  authorized: boolean;
  title: string;
  description: string;
  children: React.ReactNode;
}

export async function AdminShell({
  authorized,
  title,
  description,
  children
}: AdminShellProps) {
  if (!authorized) {
    return (
      <main className="mx-auto min-h-screen w-full max-w-6xl px-6 py-8 sm:px-8 lg:px-10">
        <AdminLoginForm />
      </main>
    );
  }
  const host = (await headers()).get("host");
  const localAdmin = host && localAdminEnabled(`http://${host}`);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-6 px-6 py-8 sm:px-8 lg:px-10">
      <AdminNav />
      {localAdmin && <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">Administração local sem login · Ambiente de desenvolvimento. As alterações são registadas como Administrador local.</p>}
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-ocean-700">
          Administração
        </p>
        <h1 className="mt-2 text-3xl font-bold text-ocean-900">{title}</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          {description}
        </p>
      </header>
      {children}
    </main>
  );
}

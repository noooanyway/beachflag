import { AdminLoginForm } from "./admin-login-form";
import { AdminNav } from "./admin-nav";

interface AdminShellProps {
  authorized: boolean;
  title: string;
  description: string;
  children: React.ReactNode;
}

export function AdminShell({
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

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-6 px-6 py-8 sm:px-8 lg:px-10">
      <AdminNav />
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

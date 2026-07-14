import Link from "next/link";
import { canAccessAdmin, formatUserRole } from "@/domain/auth/roles";
import { getCurrentSessionFromServerContext } from "@/lib/admin/auth";
import { LogoutButton } from "./logout-button";

export async function PublicAuthNav() {
  const session = await getCurrentSessionFromServerContext();

  return (
    <nav className="flex flex-wrap items-center justify-end gap-3 border-b border-ocean-100 pb-4">
      <Link className="text-sm font-semibold text-ocean-800" href="/">
        BeachFlag
      </Link>
      {session ? (
        <>
          <span className="text-sm text-slate-600">
            {session.user.name ?? session.user.email} ·{" "}
            {formatUserRole(session.user.role)}
          </span>
          <Link className="text-sm font-semibold text-ocean-800" href="/account">
            A minha conta
          </Link>
          {canAccessAdmin(session.user.role) ? (
            <Link className="text-sm font-semibold text-ocean-800" href="/admin">
              Admin
            </Link>
          ) : null}
          <LogoutButton />
        </>
      ) : (
        <>
          <Link className="text-sm font-semibold text-ocean-800" href="/login">
            Entrar
          </Link>
          <Link
            className="rounded-md bg-ocean-700 px-3 py-2 text-sm font-semibold text-white"
            href="/register"
          >
            Criar conta
          </Link>
        </>
      )}
    </nav>
  );
}

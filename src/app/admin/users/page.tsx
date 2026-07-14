import { AdminShell } from "@/components/admin/admin-shell";
import { AdminUsersTable } from "@/components/admin/admin-users-table";
import { ErrorState } from "@/components/error-state";
import { isAdminServerContextAuthorized } from "@/lib/admin/auth";
import { listAdminUsers } from "@/lib/db/admin-users";

export const dynamic = "force-dynamic";

interface AdminUsersPageProps {
  searchParams: Promise<{
    query?: string;
    role?: string;
    status?: string;
  }>;
}

export default async function AdminUsersPage({
  searchParams
}: AdminUsersPageProps) {
  const authorized = await isAdminServerContextAuthorized({ requireAdmin: true });
  const filters = await searchParams;
  const result = authorized ? await loadUsers(filters) : null;

  return (
    <AdminShell
      authorized={authorized}
      description="Gerir roles, estado da conta e fontes verificadas."
      title="Utilizadores"
    >
      {result?.ok ? (
        <div className="grid gap-5">
          <UserFilters />
          <AdminUsersTable users={result.users} />
        </div>
      ) : (
        <ErrorState
          description={
            result?.error ??
            "Inicia sessão com uma conta de administrador para gerir utilizadores."
          }
        />
      )}
    </AdminShell>
  );
}

function UserFilters() {
  return (
    <form className="grid gap-3 rounded-lg border border-ocean-100 bg-white p-4 shadow-sm md:grid-cols-3">
      <input
        className="h-10 rounded-md border border-slate-300 px-3"
        name="query"
        placeholder="Pesquisar nome/email"
      />
      <select className="h-10 rounded-md border border-slate-300 px-3" name="role">
        <option value="">Todas as roles</option>
        <option value="normal_user">Utilizador normal</option>
        <option value="trusted_user">Utilizador confiável</option>
        <option value="lifeguard">Nadador-salvador</option>
        <option value="concessionaire">Concessionário</option>
        <option value="municipality">Município</option>
        <option value="moderator">Moderador</option>
        <option value="admin">Administrador</option>
      </select>
      <button
        className="h-10 rounded-md bg-ocean-700 px-4 text-sm font-semibold text-white"
        type="submit"
      >
        Filtrar
      </button>
    </form>
  );
}

async function loadUsers(filters: { query?: string; role?: string; status?: string }) {
  try {
    return {
      ok: true as const,
      users: await listAdminUsers({
        query: normalizeFilter(filters.query),
        role: normalizeFilter(filters.role),
        status: normalizeFilter(filters.status)
      })
    };
  } catch {
    return {
      ok: false as const,
      error:
        "Não foi possível carregar utilizadores. Confirma a ligação à base de dados."
    };
  }
}

function normalizeFilter(value: string | undefined) {
  return value && value.trim() ? value : undefined;
}

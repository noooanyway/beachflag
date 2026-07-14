"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  formatUserRole,
  formatUserStatus,
  formatVerifiedType,
  userRoles,
  userStatuses,
  verifiedTypes
} from "@/domain/auth/roles";

interface AdminUser {
  id: string;
  name: string | null;
  email: string | null;
  role: string;
  status: string;
  reputationScore: number;
  verifiedType: string | null;
  isTrusted: boolean;
}

export function AdminUsersTable({ users }: { users: AdminUser[] }) {
  if (!users.length) {
    return (
      <section className="rounded-lg border border-ocean-100 bg-white p-5 text-sm text-slate-600 shadow-sm">
        Sem utilizadores.
      </section>
    );
  }

  return (
    <section className="grid gap-4">
      {users.map((user) => (
        <AdminUserRow key={user.id} user={user} />
      ))}
    </section>
  );
}

function AdminUserRow({ user }: { user: AdminUser }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);

    try {
      const response = await fetch(`/api/admin/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: formData.get("role"),
          status: formData.get("status"),
          verifiedType: formData.get("verifiedType") || null,
          isTrusted: formData.get("isTrusted") === "on",
          note: formData.get("note") || undefined
        })
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(payload?.error ?? "Não foi possível atualizar utilizador.");
      }

      setMessage("Utilizador atualizado.");
      router.refresh();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Erro ao atualizar utilizador."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <article className="rounded-lg border border-ocean-100 bg-white p-5 shadow-sm">
      <div className="grid gap-2 sm:grid-cols-[1fr_auto] sm:items-start">
        <div>
          <h2 className="text-lg font-semibold text-ocean-900">
            <Link
              className="transition hover:text-ocean-700"
              href={`/admin/users/${user.id}`}
            >
              {user.name ?? "Sem nome"}
            </Link>
          </h2>
          <p className="text-sm text-slate-600">{user.email ?? "Sem email"}</p>
          <p className="mt-1 text-sm text-slate-600">
            {formatUserRole(user.role)} · {formatUserStatus(user.status)} ·{" "}
            {formatVerifiedType(user.verifiedType)}
          </p>
        </div>
        <span className="rounded-full bg-ocean-50 px-3 py-1 text-xs font-semibold text-ocean-800">
          Reputação {user.reputationScore.toFixed(0)}
        </span>
      </div>
      <form className="mt-4 grid gap-3 md:grid-cols-4" onSubmit={handleSubmit}>
        <label className="grid gap-2 text-sm font-medium text-slate-800">
          Role
          <select
            className="h-10 rounded-md border border-slate-300 px-3"
            defaultValue={user.role}
            name="role"
          >
            {userRoles.map((role) => (
              <option key={role} value={role}>
                {formatUserRole(role)}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-2 text-sm font-medium text-slate-800">
          Estado
          <select
            className="h-10 rounded-md border border-slate-300 px-3"
            defaultValue={user.status}
            name="status"
          >
            {userStatuses.map((status) => (
              <option key={status} value={status}>
                {formatUserStatus(status)}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-2 text-sm font-medium text-slate-800">
          Verificação
          <select
            className="h-10 rounded-md border border-slate-300 px-3"
            defaultValue={user.verifiedType ?? ""}
            name="verifiedType"
          >
            <option value="">Sem verificação</option>
            {verifiedTypes.map((verifiedType) => (
              <option key={verifiedType} value={verifiedType}>
                {formatVerifiedType(verifiedType)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-end gap-2 text-sm font-medium text-slate-800">
          <input
            className="mb-3 h-4 w-4"
            defaultChecked={user.isTrusted}
            name="isTrusted"
            type="checkbox"
          />
          <span className="mb-2">Trusted</span>
        </label>
        <label className="grid gap-2 text-sm font-medium text-slate-800 md:col-span-3">
          Nota de auditoria
          <input
            className="h-10 rounded-md border border-slate-300 px-3"
            name="note"
            placeholder="Motivo da alteração"
          />
        </label>
        <div className="flex items-end">
          <button
            className="h-10 w-full rounded-md bg-ocean-700 px-4 text-sm font-semibold text-white disabled:bg-slate-300"
            disabled={isSubmitting}
            type="submit"
          >
            Guardar
          </button>
        </div>
      </form>
      {message ? <p className="mt-3 text-sm text-emerald-700">{message}</p> : null}
      {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
    </article>
  );
}

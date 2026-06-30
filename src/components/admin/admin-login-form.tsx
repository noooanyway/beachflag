"use client";

import { useState, type FormEvent } from "react";

export function AdminLoginForm() {
  const [token, setToken] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/admin/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token })
      });

      if (!response.ok) {
        throw new Error("Token admin inválido.");
      }

      window.location.reload();
    } catch (loginError) {
      setError(
        loginError instanceof Error
          ? loginError.message
          : "Não foi possível validar o token."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="mx-auto mt-12 w-full max-w-md rounded-lg border border-ocean-100 bg-white p-6 shadow-sm">
      <h1 className="text-2xl font-bold text-ocean-900">Acesso admin</h1>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        Introduz o token definido em `ADMIN_ACCESS_TOKEN`. Esta proteção é
        apenas para desenvolvimento/MVP.
      </p>
      <form className="mt-5 grid gap-4" onSubmit={handleSubmit}>
        <label className="grid gap-2 text-sm font-medium text-slate-800">
          Token admin
          <input
            className="h-11 rounded-md border border-slate-300 px-3 text-slate-900 outline-none focus:border-ocean-500 focus:ring-2 focus:ring-ocean-100"
            onChange={(event) => setToken(event.target.value)}
            type="password"
            value={token}
          />
        </label>
        {error ? (
          <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
          </p>
        ) : null}
        <button
          className="h-11 rounded-md bg-ocean-700 px-4 text-sm font-semibold text-white transition hover:bg-ocean-900 disabled:bg-slate-300"
          disabled={isSubmitting}
          type="submit"
        >
          {isSubmitting ? "A validar..." : "Entrar"}
        </button>
      </form>
    </section>
  );
}

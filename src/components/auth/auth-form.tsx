"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

interface AuthFormProps {
  mode: "login" | "register";
}

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);

    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.get("name"),
          email: formData.get("email"),
          password: formData.get("password")
        })
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(payload?.error ?? "Não foi possível autenticar.");
      }

      router.push("/account");
      router.refresh();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Não foi possível autenticar."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="grid gap-4" onSubmit={handleSubmit}>
      {mode === "register" ? (
        <label className="grid gap-2 text-sm font-medium text-slate-800">
          Nome
          <input
            className="h-11 rounded-md border border-slate-300 px-3"
            name="name"
            required
          />
        </label>
      ) : null}
      <label className="grid gap-2 text-sm font-medium text-slate-800">
        Email
        <input
          className="h-11 rounded-md border border-slate-300 px-3"
          name="email"
          required
          type="email"
        />
      </label>
      <label className="grid gap-2 text-sm font-medium text-slate-800">
        Password
        <input
          className="h-11 rounded-md border border-slate-300 px-3"
          name="password"
          required
          type="password"
        />
      </label>
      {mode === "register" ? (
        <p className="text-xs leading-5 text-slate-500">
          A password deve ter pelo menos 10 caracteres, uma maiúscula, uma
          minúscula e um número.
        </p>
      ) : null}
      {error ? (
        <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      ) : null}
      <button
        className="h-11 rounded-md bg-ocean-700 px-4 text-sm font-semibold text-white disabled:bg-slate-300"
        disabled={isSubmitting}
        type="submit"
      >
        {isSubmitting
          ? "A processar..."
          : mode === "register"
            ? "Criar conta"
            : "Entrar"}
      </button>
    </form>
  );
}

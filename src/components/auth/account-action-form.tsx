"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type Action = "forgot-password" | "reset-password" | "verify-email" | "request-verification" | "logout-all";
const labels: Record<Action, string> = {
  "forgot-password": "Enviar ligação de recuperação", "reset-password": "Guardar nova password",
  "verify-email": "Confirmar o meu email", "request-verification": "Enviar email de confirmação",
  "logout-all": "Terminar todas as sessões"
};
export function AccountActionForm({ action }: { action: Action }) {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const router = useRouter();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setMessage(""); setBusy(true);
    const form = new FormData(event.currentTarget);
    try {
      if (action === "reset-password" && form.get("password") !== form.get("confirmPassword")) throw new Error("As passwords não coincidem.");
      const token = new URLSearchParams(window.location.hash.slice(1)).get("token");
      if ((action === "reset-password" || action === "verify-email") && !token?.match(/^[a-f0-9]{64}$/)) {
        throw new Error("Esta ligação está incompleta. Abre a ligação do email ou pede uma nova.");
      }
      const response = await fetch(`/api/auth/${action}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.get("email"), password: form.get("password"), token })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Não foi possível concluir o pedido.");
      setMessage(payload.message || (action === "reset-password" ? "Password alterada. Inicia sessão com a nova password." : "Email confirmado."));
      setDone(true);
      if (action === "verify-email" || action === "reset-password") window.history.replaceState(null, "", window.location.pathname);
      if (action === "logout-all") { router.push("/login"); router.refresh(); }
      if (action === "verify-email") router.refresh();
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Pedido indisponível."); }
    finally { setBusy(false); }
  }
  return <form className="mt-4 grid gap-4" onSubmit={submit}>
    {action === "forgot-password" && <label className="grid gap-2 text-sm">Email
      <input className="h-11 rounded-md border px-3" type="email" name="email" autoComplete="email" required maxLength={180} />
    </label>}
    {action === "reset-password" && <>
      <label className="grid gap-2 text-sm">Nova password
        <input className="h-11 rounded-md border px-3" type="password" name="password" autoComplete="new-password" required minLength={10} maxLength={200} />
      </label>
      <label className="grid gap-2 text-sm">Repetir nova password
        <input className="h-11 rounded-md border px-3" type="password" name="confirmPassword" autoComplete="new-password" required minLength={10} maxLength={200} />
      </label>
      <p className="text-sm text-slate-600">Usa pelo menos 10 caracteres, uma maiúscula, uma minúscula e um número. A alteração termina as sessões abertas.</p>
    </>}
    {error && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {message && <p role="status" className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-900">{message}</p>}
    {!done && <button className="min-h-11 rounded-md bg-ocean-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" disabled={busy}>{busy ? "A processar…" : labels[action]}</button>}
    {done && action === "reset-password" && <Link className="font-semibold text-ocean-800" href="/login">Entrar</Link>}
    {done && action === "verify-email" && <Link className="font-semibold text-ocean-800" href="/account">Voltar à minha conta</Link>}
    {error && (action === "reset-password" || action === "verify-email") && <Link className="text-sm font-semibold text-ocean-800" href={action === "reset-password" ? "/forgot-password" : "/account"}>Pedir uma nova ligação</Link>}
  </form>;
}

"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function LogoutButton() {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function logout() {
    setIsSubmitting(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <button
      className="text-sm font-semibold text-ocean-800 hover:text-ocean-950 disabled:text-slate-400"
      disabled={isSubmitting}
      onClick={logout}
      type="button"
    >
      Terminar sessão
    </button>
  );
}

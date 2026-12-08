import { AccountActionForm } from "@/components/auth/account-action-form";
import { PublicAuthNav } from "@/components/auth/public-auth-nav";
export const metadata = { referrer: "no-referrer" as const };
export default function ResetPasswordPage() {
  return <main className="mx-auto grid max-w-xl gap-8 px-6 py-8"><PublicAuthNav />
    <section className="rounded-lg border bg-white p-6"><h1 className="text-2xl font-bold text-ocean-900">Definir nova password</h1>
      <AccountActionForm action="reset-password" />
    </section></main>;
}

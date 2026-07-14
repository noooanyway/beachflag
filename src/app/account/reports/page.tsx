import Link from "next/link";
import { PublicAuthNav } from "@/components/auth/public-auth-nav";
import { getCurrentSessionFromServerContext } from "@/lib/admin/auth";
import { listUserReportHistory } from "@/lib/db/reputation";
import {
  formatFlagColor,
  formatRelativeTime,
  formatSourceType
} from "@/lib/ui/format";

export const dynamic = "force-dynamic";

export default async function AccountReportsPage() {
  const session = await getCurrentSessionFromServerContext();

  if (!session) {
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-4xl flex-col gap-8 px-6 py-8">
        <PublicAuthNav />
        <section className="rounded-lg border border-ocean-100 bg-white p-6 shadow-sm">
          <h1 className="text-2xl font-bold text-ocean-900">
            Histórico de contribuições
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Inicia sessão para veres os teus reports.
          </p>
          <Link
            className="mt-5 inline-flex h-10 items-center rounded-md bg-ocean-700 px-4 text-sm font-semibold text-white"
            href="/login"
          >
            Entrar
          </Link>
        </section>
      </main>
    );
  }

  const reports = await listUserReportHistory(session.user.id, 100);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-8 px-6 py-8">
      <PublicAuthNav />
      <section className="rounded-lg border border-ocean-100 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-ocean-900">
          Histórico de contribuições
        </h1>
        <div className="mt-5 overflow-hidden rounded-md border border-slate-200">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-3 py-2">Praia</th>
                <th className="px-3 py-2">Cor</th>
                <th className="px-3 py-2">Fonte</th>
                <th className="px-3 py-2">Data</th>
                <th className="px-3 py-2">Foto</th>
                <th className="px-3 py-2">Reputação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {reports.map((report) => (
                <tr key={report.id}>
                  <td className="px-3 py-2">
                    <Link
                      className="font-semibold text-ocean-800"
                      href={`/beaches/${report.beachSlug}`}
                    >
                      {report.beachName}
                    </Link>
                  </td>
                  <td className="px-3 py-2">{formatFlagColor(report.color)}</td>
                  <td className="px-3 py-2">
                    {formatSourceType(report.sourceType)}
                  </td>
                  <td className="px-3 py-2">
                    {formatRelativeTime(report.reportedAt)}
                  </td>
                  <td className="px-3 py-2">
                    {report.hasPhoto
                      ? report.photoValidationStatus ?? "Pendente"
                      : "Sem foto"}
                  </td>
                  <td className="px-3 py-2">
                    {report.reputationPoints > 0 ? "+" : ""}
                    {report.reputationPoints}
                  </td>
                </tr>
              ))}
              {!reports.length ? (
                <tr>
                  <td className="px-3 py-5 text-slate-600" colSpan={6}>
                    Ainda não submeteste reports.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}

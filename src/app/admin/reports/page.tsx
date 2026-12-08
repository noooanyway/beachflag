import { AdminRecentReportsTable } from "@/components/admin/admin-recent-reports-table";
import { AdminShell } from "@/components/admin/admin-shell";
import { ErrorState } from "@/components/error-state";
import { isAdminServerContextAuthorized } from "@/lib/admin/auth";
import { getAdminBeachOptions, getAdminReports } from "@/lib/db/admin";
import { formatFlagColor, formatSourceType } from "@/lib/ui/format";

export const dynamic = "force-dynamic";

interface AdminReportsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const colors = [
  "green",
  "yellow",
  "red",
  "checkered",
  "blue",
  "no_flag_visible",
  "unknown"
];

const sourceTypes = [
  "normal_user",
  "trusted_user",
  "lifeguard",
  "concessionaire",
  "municipality",
  "admin",
  "camera_ml_low",
  "camera_ml_medium",
  "camera_ml_high",
  "camera_manual",
  "system"
];

export default async function AdminReportsPage({
  searchParams
}: AdminReportsPageProps) {
  const authorized = await isAdminServerContextAuthorized();
  const params = await searchParams;
  const result = authorized ? await loadReports(params) : null;

  return (
    <AdminShell
      authorized={authorized}
      description="Consulta reports recentes e filtra por praia, cor, fonte ou janela temporal."
      title="Reports recentes"
    >
      {result?.ok ? (
        <div className="grid gap-5">
          <form className="grid gap-3 rounded-lg border border-ocean-100 bg-white p-4 shadow-sm md:grid-cols-5">
            <select
              className="h-10 rounded-md border border-slate-300 px-3 text-sm"
              defaultValue={readParam(params.beachId)}
              name="beachId"
            >
              <option value="">Todas as praias</option>
              {result.beaches.map((beach) => (
                <option key={beach.id} value={beach.id}>
                  {beach.name}
                </option>
              ))}
            </select>
            <select
              className="h-10 rounded-md border border-slate-300 px-3 text-sm"
              defaultValue={readParam(params.color)}
              name="color"
            >
              <option value="">Todas as cores</option>
              {colors.map((color) => (
                <option key={color} value={color}>
                  {formatFlagColor(color)}
                </option>
              ))}
            </select>
            <select
              className="h-10 rounded-md border border-slate-300 px-3 text-sm"
              defaultValue={readParam(params.sourceType)}
              name="sourceType"
            >
              <option value="">Todas as fontes</option>
              {sourceTypes.map((sourceType) => (
                <option key={sourceType} value={sourceType}>
                  {formatSourceType(sourceType)}
                </option>
              ))}
            </select>
            <select
              className="h-10 rounded-md border border-slate-300 px-3 text-sm"
              defaultValue={readParam(params.last24h) || "true"}
              name="last24h"
            >
              <option value="true">Últimas 24h</option>
              <option value="false">Todos</option>
            </select>
            <button
              className="h-10 rounded-md bg-ocean-700 px-4 text-sm font-semibold text-white"
              type="submit"
            >
              Filtrar
            </button>
          </form>
          <AdminRecentReportsTable reports={result.reports} />
        </div>
      ) : (
        <ErrorState
          description={
            result?.error ??
            "Inicia sessão com uma conta de moderador ou administrador para aceder ao painel."
          }
        />
      )}
    </AdminShell>
  );
}

async function loadReports(params: Record<string, string | string[] | undefined>) {
  try {
    const [reports, beaches] = await Promise.all([
      getAdminReports({
        beachId: readParam(params.beachId) || undefined,
        color: readParam(params.color) || undefined,
        sourceType: readParam(params.sourceType) || undefined,
        last24h: readParam(params.last24h) || "true"
      }),
      getAdminBeachOptions()
    ]);

    return { ok: true as const, reports, beaches };
  } catch {
    return {
      ok: false as const,
      error:
        "Não foi possível carregar reports. Confirma a ligação à base de dados."
    };
  }
}

function readParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

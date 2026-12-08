import Link from "next/link";
import { formatRelativeTime } from "@/lib/ui/format";
import { AdminModerationItemActions } from "./admin-moderation-actions";
import { AdminReportRejection } from "./admin-report-rejection";

interface ModerationItem {
  id: string;
  type: string;
  status: string;
  priority: string;
  reason: string;
  beachSlug: string | null;
  beachName: string | null;
  userName: string | null;
  flagReportId: string | null;
  createdAt: Date | string;
}

export function AdminModerationTable({ items }: { items: ModerationItem[] }) {
  if (!items.length) {
    return (
      <section className="rounded-lg border border-ocean-100 bg-white p-5 text-sm text-slate-600 shadow-sm">
        Sem itens na fila de moderação.
      </section>
    );
  }

  return (
    <section className="grid gap-4">
      {items.map((item) => (
        <article
          className="rounded-lg border border-ocean-100 bg-white p-5 shadow-sm"
          key={item.id}
        >
          <div className="grid gap-3 lg:grid-cols-[1fr_auto] lg:items-start">
            <div>
              <div className="flex flex-wrap gap-2 text-xs font-semibold uppercase tracking-wide">
                <span className="rounded-full bg-ocean-50 px-2.5 py-1 text-ocean-800">
                  {formatQueueType(item.type)}
                </span>
                <span className="rounded-full bg-amber-50 px-2.5 py-1 text-amber-800">
                  Prioridade {formatPriority(item.priority)}
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">
                  {formatStatus(item.status)}
                </span>
              </div>
              <h2 className="mt-3 text-lg font-semibold text-ocean-900">
                {item.reason}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                {item.beachSlug && item.beachName ? (
                  <Link
                    className="font-semibold text-ocean-800"
                    href={`/admin/beaches/${item.beachSlug}`}
                  >
                    {item.beachName}
                  </Link>
                ) : (
                  "Sem praia associada"
                )}
                {item.userName ? ` · ${item.userName}` : ""}
                {item.flagReportId ? ` · report ${item.flagReportId}` : ""}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                {formatRelativeTime(item.createdAt)}
              </p>
            </div>
            <div className="grid gap-2">
              <AdminModerationItemActions itemId={item.id} />
              {item.type === "suspicious_report" && item.flagReportId &&
                (item.status === "open" || item.status === "in_review") && (
                  <AdminReportRejection reportId={item.flagReportId} />
                )}
            </div>
          </div>
        </article>
      ))}
    </section>
  );
}

function formatQueueType(type: string) {
  const labels: Record<string, string> = {
    suspicious_report: "Report suspeito",
    conflicting_reports: "Conflitos",
    photo_review: "Foto pendente",
    abuse_pattern: "Padrão de abuso",
    stale_beach: "Praia stale",
    low_confidence_state: "Confiança baixa"
  };

  return labels[type] ?? type;
}

function formatPriority(priority: string) {
  const labels: Record<string, string> = {
    low: "baixa",
    medium: "média",
    high: "alta",
    urgent: "urgente"
  };

  return labels[priority] ?? priority;
}

function formatStatus(status: string) {
  const labels: Record<string, string> = {
    open: "Aberto",
    in_review: "Em revisão",
    resolved: "Resolvido",
    dismissed: "Dispensado"
  };

  return labels[status] ?? status;
}

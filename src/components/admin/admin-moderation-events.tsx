import { formatRelativeTime } from "@/lib/ui/format";

interface ModerationEvent {
  id: string;
  action: string;
  notes: string | null;
  createdAt: Date | string;
}

export function AdminModerationEvents({
  events
}: {
  events: ModerationEvent[];
}) {
  return (
    <section className="rounded-lg border border-ocean-100 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-ocean-900">
        Eventos de moderação
      </h2>
      <ul className="mt-4 divide-y divide-slate-100">
        {events.map((event) => (
          <li className="py-3 first:pt-0 last:pb-0" key={event.id}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-medium text-slate-900">{event.action}</p>
                <p className="mt-1 text-sm text-slate-600">
                  {event.notes ?? "Sem nota"}
                </p>
              </div>
              <p className="text-sm text-slate-500">
                {formatRelativeTime(event.createdAt)}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

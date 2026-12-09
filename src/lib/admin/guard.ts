import { canAccessAdmin, canManageCriticalAdmin } from "@/domain/auth/roles";
import { forbidden, unauthorized } from "@/lib/api/errors";
import { getCurrentSessionFromRequest } from "./auth";

export async function requireAdminRequest(
  request: Request,
  options: { requireAdmin?: boolean } = {}
) {
  const origin = request.headers.get("origin");
  // Next.js can expose an internal hostname behind a proxy or dev server.
  // Prefer the operator's canonical public origin; never trust forwarding headers.
  const expectedOrigin = new URL(process.env.APP_URL || request.url).origin;
  if (
    !["GET", "HEAD", "OPTIONS"].includes(request.method) &&
    (request.headers.get("sec-fetch-site") === "cross-site" ||
      (origin && origin !== expectedOrigin))
  ) {
    forbidden("Origem do pedido não autorizada.");
  }
  const session = await getCurrentSessionFromRequest(request, { allowLocalAdmin: true });

  if (!session) {
    unauthorized("É necessário iniciar sessão.");
  }

  if (session.user.status !== "active") {
    forbidden("Conta suspensa ou inativa.");
  }

  const allowed = options.requireAdmin
    ? canManageCriticalAdmin(session.user.role)
    : canAccessAdmin(session.user.role);

  if (!allowed) {
    forbidden("Sem permissão.");
  }

  return session;
}

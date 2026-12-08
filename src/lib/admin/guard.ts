import { canAccessAdmin, canManageCriticalAdmin } from "@/domain/auth/roles";
import { forbidden, unauthorized } from "@/lib/api/errors";
import { getCurrentSessionFromRequest } from "./auth";

export async function requireAdminRequest(
  request: Request,
  options: { requireAdmin?: boolean } = {}
) {
  const origin = request.headers.get("origin");
  if (
    !["GET", "HEAD", "OPTIONS"].includes(request.method) &&
    (request.headers.get("sec-fetch-site") === "cross-site" ||
      (origin && origin !== new URL(request.url).origin))
  ) {
    forbidden("Origem do pedido não autorizada.");
  }
  const session = await getCurrentSessionFromRequest(request);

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

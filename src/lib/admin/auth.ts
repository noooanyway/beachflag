import { cookies, headers } from "next/headers";
import { getLocalAdminSession } from "./local-admin";
import { localAdminEnabled } from "@/domain/auth/local-admin";
import type { UserRole } from "@/domain/auth/roles";
import { canAccessAdmin, canManageCriticalAdmin } from "@/domain/auth/roles";
import {
  AUTH_SESSION_COOKIE_NAME,
  getSessionFromRequest,
  getSessionFromToken,
  type AuthSession
} from "@/lib/auth/session";

export async function getCurrentSessionFromServerContext(options: { allowLocalAdmin?: boolean } = {}) {
  if (options.allowLocalAdmin) {
    const host = (await headers()).get("host");
    const local = host ? await getLocalAdminSession(`http://${host}`) : null;
    if (local) return local;
  }
  const cookieStore = await cookies();

  return getSessionFromToken(cookieStore.get(AUTH_SESSION_COOKIE_NAME)?.value);
}

export async function getCurrentSessionFromRequest(request: Request, options: { allowLocalAdmin?: boolean } = {}) {
  if (options.allowLocalAdmin) {
    const host = request.headers.get("host");
    const local = (!host || localAdminEnabled(`http://${host}`)) ? await getLocalAdminSession(request.url) : null;
    if (local) return local;
  }
  return getSessionFromRequest(request);
}

export async function isAdminRequestAuthorized(
  request: Request,
  options: { requireAdmin?: boolean } = {}
) {
  const session = await getCurrentSessionFromRequest(request, { allowLocalAdmin: true });

  return isSessionAuthorized(session, options);
}

export async function isAdminServerContextAuthorized(
  options: { requireAdmin?: boolean } = {}
) {
  const session = await getCurrentSessionFromServerContext({ allowLocalAdmin: true });

  return isSessionAuthorized(session, options);
}

export function isSessionAuthorized(
  session: AuthSession | null,
  options: { requireAdmin?: boolean } = {}
) {
  if (!session || session.user.status !== "active") {
    return false;
  }

  return options.requireAdmin
    ? canManageCriticalAdmin(session.user.role)
    : canAccessAdmin(session.user.role);
}

export function getRoleFromSession(session: AuthSession | null): UserRole | null {
  return session?.user.role ?? null;
}

import { cookies, headers } from "next/headers";

export const ADMIN_COOKIE_NAME = "beachflag_admin_token";
export const ADMIN_TOKEN_HEADER = "x-admin-token";

export function getConfiguredAdminToken() {
  return process.env.ADMIN_ACCESS_TOKEN;
}

export function isAdminTokenValid(
  providedToken: string | null | undefined,
  configuredToken = getConfiguredAdminToken()
): boolean {
  return Boolean(configuredToken) && providedToken === configuredToken;
}

export async function getAdminTokenFromRequest(request: Request) {
  const authHeader = request.headers.get("authorization");

  if (authHeader?.startsWith("Bearer ")) {
    return authHeader.slice("Bearer ".length);
  }

  return (
    request.headers.get(ADMIN_TOKEN_HEADER) ??
    readCookieFromHeader(request.headers.get("cookie"), ADMIN_COOKIE_NAME)
  );
}

export async function isAdminRequestAuthorized(request: Request) {
  return isAdminTokenValid(await getAdminTokenFromRequest(request));
}

export async function getAdminTokenFromServerContext() {
  const requestHeaders = await headers();
  const authHeader = requestHeaders.get("authorization");

  if (authHeader?.startsWith("Bearer ")) {
    return authHeader.slice("Bearer ".length);
  }

  const cookieStore = await cookies();

  return (
    requestHeaders.get(ADMIN_TOKEN_HEADER) ??
    cookieStore.get(ADMIN_COOKIE_NAME)?.value
  );
}

export async function isAdminServerContextAuthorized() {
  return isAdminTokenValid(await getAdminTokenFromServerContext());
}

function readCookieFromHeader(cookieHeader: string | null, name: string) {
  if (!cookieHeader) {
    return undefined;
  }

  const cookiesByName = new Map(
    cookieHeader.split(";").map((cookie) => {
      const [cookieName, ...valueParts] = cookie.trim().split("=");

      return [cookieName, valueParts.join("=")] as const;
    })
  );

  return cookiesByName.get(name);
}

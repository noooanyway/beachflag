export interface LocalAdminSettings {
  NODE_ENV?: string;
  LOCAL_ADMIN_BYPASS?: string;
  APP_URL?: string;
  DATABASE_URL?: string;
}

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function localAdminEnabled(address: string, settings: LocalAdminSettings = process.env) {
  if (settings.NODE_ENV !== "development" || settings.LOCAL_ADMIN_BYPASS !== "true") return false;
  try {
    const request = new URL(address);
    const app = new URL(settings.APP_URL ?? "");
    const database = new URL(settings.DATABASE_URL ?? "");
    return [request, app].every((url) => ["http:", "https:"].includes(url.protocol) &&
      !url.username && !url.password && LOOPBACK_HOSTS.has(url.hostname)) &&
      request.port === app.port && LOOPBACK_HOSTS.has(database.hostname);
  } catch { return false; }
}

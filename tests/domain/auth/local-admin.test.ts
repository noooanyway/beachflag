import { describe, expect, it } from "vitest";
import { localAdminEnabled } from "@/domain/auth/local-admin";

const settings = { NODE_ENV: "development", LOCAL_ADMIN_BYPASS: "true", APP_URL: "http://localhost:3000", DATABASE_URL: "postgresql://postgres:password@localhost:5432/beachflag" };
describe("administração local sem login", () => {
  it.each(["localhost", "127.0.0.1", "[::1]"])("permite loopback %s com configuração explícita", (host) => {
    expect(localAdminEnabled(`http://${host}:3000/admin`, settings)).toBe(true);
  });
  it.each(["production", "test", undefined])("recusa ambiente %s", (NODE_ENV) => {
    expect(localAdminEnabled("http://localhost:3000/admin", { ...settings, NODE_ENV })).toBe(false);
  });
  it.each(["false", "", undefined])("exige opção explícita %s", (LOCAL_ADMIN_BYPASS) => {
    expect(localAdminEnabled("http://localhost:3000/admin", { ...settings, LOCAL_ADMIN_BYPASS })).toBe(false);
  });
  it.each(["https://example.com", "http://localhost.evil:3000", "http://192.168.1.2:3000", "http://localhost:3100", "http://user@localhost:3000", "inválido"])("recusa endereço %s", (address) => {
    expect(localAdminEnabled(address, settings)).toBe(false);
  });
  it("recusa aplicação ou base de dados remota e configuração incompleta", () => {
    for (const overrides of [{ APP_URL: "https://example.com" }, { DATABASE_URL: "postgresql://user:pass@remote.example/db" }, { DATABASE_URL: undefined }]) {
      expect(localAdminEnabled("http://localhost:3000", { ...settings, ...overrides })).toBe(false);
    }
  });
});

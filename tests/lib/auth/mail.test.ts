// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ send: vi.fn(), transport: vi.fn(), write: vi.fn(), mkdir: vi.fn() }));
vi.mock("nodemailer", () => ({ default: { createTransport: mocks.transport } }));
vi.mock("node:fs/promises", () => ({ writeFile: mocks.write, mkdir: mocks.mkdir }));
import { accountMailConfiguration, sendAccountMail } from "@/lib/auth/mail";
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("SMTP_HOST", ""); vi.stubEnv("MAIL_FROM", ""); vi.stubEnv("SMTP_USER", "");
  vi.stubEnv("APP_URL", "http://localhost:3000"); vi.stubEnv("NODE_ENV", "development");
  mocks.transport.mockReturnValue({ sendMail: mocks.send });
});
afterEach(() => vi.unstubAllEnvs());
describe("account mail delivery configuration", () => {
  it("writes development messages privately without making a network request", async () => {
    await sendAccountMail({ to: "test@example.test", subject: "Teste", text: "Ligação de teste" });
    expect(mocks.write).toHaveBeenCalledWith(expect.stringContaining(".local"), expect.any(String), { mode: 0o600 });
    expect(mocks.transport).not.toHaveBeenCalled();
  });
  it("fails closed in production without HTTPS or SMTP", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(accountMailConfiguration).toThrow();
    vi.stubEnv("APP_URL", "https://beachflag.example");
    expect(accountMailConfiguration).toThrow();
  });
  it("requires encrypted SMTP and disables file and URL access in email content", async () => {
    vi.stubEnv("SMTP_HOST", "smtp.example.test"); vi.stubEnv("MAIL_FROM", "BeachFlag <no-reply@example.test>");
    vi.stubEnv("SMTP_PORT", "465");
    await sendAccountMail({ to: "test@example.test", subject: "Teste", text: "Teste" });
    expect(mocks.transport).toHaveBeenCalledWith(expect.objectContaining({
      secure: true, requireTLS: true, disableFileAccess: true, disableUrlAccess: true
    }));
    expect(mocks.send).toHaveBeenCalledOnce();
    expect(mocks.write).not.toHaveBeenCalled();
  });
});

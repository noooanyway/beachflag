// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  session: vi.fn(), requestToken: vi.fn(), consumeToken: vi.fn(), limit: vi.fn(), deleteSessions: vi.fn()
}));
vi.mock("@/lib/auth/session", () => ({ AUTH_SESSION_COOKIE_NAME: "beachflag_session", getSessionFromRequest: mocks.session }));
vi.mock("@/lib/db/account-tokens", () => ({ requestAccountToken: mocks.requestToken, consumeAccountToken: mocks.consumeToken }));
vi.mock("@/lib/api/rate-limit", () => ({ enforceRateLimit: mocks.limit, requestNetwork: () => "network" }));
vi.mock("@/lib/db/prisma", () => ({ prisma: { authSession: { deleteMany: mocks.deleteSessions } } }));
import { POST } from "@/app/api/auth/[action]/route";

const request = (body: unknown, headers: Record<string, string> = {}) => new Request("http://localhost:3000/api/auth/forgot-password", {
  method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body)
});
const context = (action: string) => ({ params: Promise.resolve({ action }) });
beforeEach(() => {
  vi.clearAllMocks(); mocks.session.mockResolvedValue(null);
  mocks.requestToken.mockResolvedValue(undefined); mocks.consumeToken.mockResolvedValue({ success: true });
});
describe("account lifecycle API boundaries", () => {
  it("returns the same recovery response regardless of account existence and normalizes email", async () => {
    const first = await POST(request({ email: "Known@Example.test" }), context("forgot-password"));
    const second = await POST(request({ email: "missing@example.test" }), context("forgot-password"));
    expect(await first.json()).toEqual(await second.json());
    expect(mocks.requestToken).toHaveBeenCalledWith("known@example.test", "reset_password");
    expect(mocks.limit).toHaveBeenCalledWith("accountEmail", "known@example.test");
  });
  it("rejects cross-site actions before reading or consuming tokens", async () => {
    const response = await POST(request({ token: "anything" }, { origin: "https://untrusted.test" }), context("verify-email"));
    expect(response.status).toBe(403);
    expect(mocks.consumeToken).not.toHaveBeenCalled();
  });
  it.each(["request-verification", "logout-all"])("requires an active session for %s", async (action) => {
    expect((await POST(request({}), context(action))).status).toBe(401);
    mocks.session.mockResolvedValue({ user: { id: "user", status: "suspended" } });
    expect((await POST(request({}), context(action))).status).toBe(401);
    expect(mocks.requestToken).not.toHaveBeenCalled();
    expect(mocks.deleteSessions).not.toHaveBeenCalled();
  });
  it("uses the signed-in address for verification, ignoring a supplied different address", async () => {
    mocks.session.mockResolvedValue({ user: { id: "user", status: "active", email: "owner@example.test" } });
    expect((await POST(request({ email: "other@example.test" }), context("request-verification"))).status).toBe(200);
    expect(mocks.requestToken).toHaveBeenCalledWith("owner@example.test", "verify_email");
  });
  it("revokes all of the current user's sessions and clears the browser cookie", async () => {
    mocks.session.mockResolvedValue({ user: { id: "user", status: "active" } });
    const response = await POST(request({}), context("logout-all"));
    expect(response.status).toBe(200);
    expect(mocks.deleteSessions).toHaveBeenCalledWith({ where: { userId: "user" } });
    expect(response.headers.get("set-cookie")).toContain("Max-Age=0");
  });
  it("passes the correct purpose to single-use token consumption", async () => {
    await POST(request({ token: "secret" }), context("verify-email"));
    expect(mocks.consumeToken).toHaveBeenCalledWith({ token: "secret" }, "verify_email");
    await POST(request({ token: "secret", password: "NewPassword123!" }), context("reset-password"));
    expect(mocks.consumeToken).toHaveBeenCalledWith({ token: "secret", password: "NewPassword123!" }, "reset_password");
  });
  it("rejects invalid addresses and unknown actions", async () => {
    expect((await POST(request({ email: "invalid" }), context("forgot-password"))).status).toBe(400);
    expect((await POST(request({}), context("unknown"))).status).toBe(404);
    expect(mocks.requestToken).not.toHaveBeenCalled();
  });
});

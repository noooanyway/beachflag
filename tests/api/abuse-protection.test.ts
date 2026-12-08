// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { POST as loginRoute } from "@/app/api/auth/login/route";
import { POST as registerRoute } from "@/app/api/auth/register/route";
import { POST as reportRoute } from "@/app/api/beaches/[id]/reports/route";
import { POST as uploadSnapshotRoute } from "@/app/api/admin/cameras/[id]/upload-snapshot/route";

const mocks = vi.hoisted(() => ({
  enforceRateLimit: vi.fn(),
  requestNetwork: vi.fn(),
  loginUser: vi.fn(),
  registerUser: vi.fn(),
  createFlagReportForBeach: vi.fn(),
  getCurrentSessionFromRequest: vi.fn(),
  resolveBeachId: vi.fn(),
  requireAdminRequest: vi.fn(),
  uploadCameraSnapshot: vi.fn()
}));
vi.mock("@/lib/api/rate-limit", () => ({
  enforceRateLimit: mocks.enforceRateLimit, requestNetwork: mocks.requestNetwork
}));
vi.mock("@/lib/db/auth-users", () => ({
  loginUser: mocks.loginUser, registerUser: mocks.registerUser
}));
vi.mock("@/lib/admin/auth", () => ({
  getCurrentSessionFromRequest: mocks.getCurrentSessionFromRequest
}));
vi.mock("@/lib/db/beaches", () => ({ resolveBeachId: mocks.resolveBeachId }));
vi.mock("@/lib/admin/guard", () => ({ requireAdminRequest: mocks.requireAdminRequest }));
vi.mock("@/lib/db/cameras", () => ({ uploadCameraSnapshot: mocks.uploadCameraSnapshot }));
vi.mock("@/lib/db/reports", () => ({
  createFlagReportForBeach: mocks.createFlagReportForBeach, listRecentReports: vi.fn()
}));

const origin = "http://localhost:3000";
const limited = () => new ApiError(429, "Aguarda antes de tentar novamente.", undefined, { "Retry-After": "60" });
const userInput = { name: "Teste", email: "  TEST@example.com ", password: "DevPassword123!" };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.enforceRateLimit.mockResolvedValue(undefined);
  mocks.requestNetwork.mockReturnValue("same-network");
  mocks.getCurrentSessionFromRequest.mockResolvedValue(null);
  mocks.resolveBeachId.mockResolvedValue("beach");
  mocks.requireAdminRequest.mockResolvedValue({ user: { id: "admin" } });
});

describe.each([
  { route: loginRoute, operation: "login", action: mocks.loginUser },
  { route: registerRoute, operation: "register", action: mocks.registerUser }
])("$operation protection", ({ route, operation, action }) => {
  it("limits the network before parsing a body or checking credentials", async () => {
    mocks.enforceRateLimit.mockRejectedValue(limited());
    const response = await route(new Request(origin, { method: "POST", body: "invalid JSON" }));
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("60");
    expect(action).not.toHaveBeenCalled();
    expect(mocks.enforceRateLimit).toHaveBeenCalledWith(operation + "Network", "same-network");
  });

  it("applies the normalized email limit before performing the operation", async () => {
    mocks.enforceRateLimit.mockImplementation(async (policy) => {
      if (policy === operation + "Email") throw limited();
    });
    const response = await route(new Request(origin, { method: "POST", body: JSON.stringify(userInput) }));
    expect(response.status).toBe(429);
    expect(mocks.enforceRateLimit).toHaveBeenCalledWith(operation + "Email", "test@example.com");
    expect(action).not.toHaveBeenCalled();
  });

  it("preserves successful authentication cookies and response shape", async () => {
    const user = { id: "user", role: "normal_user" };
    action.mockResolvedValue({
      user, session: { token: "test-token", expiresAt: new Date(Date.now() + 60_000) }
    });
    const response = await route(new Request(origin, { method: "POST", body: JSON.stringify(userInput) }));
    expect(response.status).toBe(operation === "register" ? 201 : 200);
    expect(await response.json()).toEqual({ user });
    expect(response.headers.get("set-cookie")).toContain("HttpOnly");
    expect(action).toHaveBeenCalledWith(expect.objectContaining({ email: "test@example.com" }));
  });
});

describe("report and photo limits", () => {
  const context = { params: Promise.resolve({ id: "beach" }) };

  it("uses the same network limit when an anonymous key is changed", async () => {
    mocks.enforceRateLimit.mockRejectedValue(limited());
    for (const anonymousUserKey of ["anon-a", "anon-b"]) {
      const request = new Request(origin, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ color: "red", sourceType: "normal_user", anonymousUserKey })
      });
      expect((await reportRoute(request, context)).status).toBe(429);
      expect(request.bodyUsed).toBe(false);
    }
    expect(mocks.enforceRateLimit.mock.calls).toEqual([
      ["reportNetwork", "same-network"], ["reportNetwork", "same-network"]
    ]);
    expect(mocks.createFlagReportForBeach).not.toHaveBeenCalled();
  });

  it("limits a signed-in account across beaches and networks", async () => {
    mocks.getCurrentSessionFromRequest.mockResolvedValue({ user: { id: "user" } });
    mocks.enforceRateLimit.mockImplementation(async (policy) => {
      if (policy === "reportUser") throw limited();
    });
    const response = await reportRoute(new Request(origin, {
      method: "POST", body: "invalid JSON"
    }), context);
    expect(response.status).toBe(429);
    expect(mocks.enforceRateLimit).toHaveBeenCalledWith("reportUser", "user");
    expect(mocks.createFlagReportForBeach).not.toHaveBeenCalled();
  });

  it("checks upload budgets before consuming a multipart body", async () => {
    mocks.enforceRateLimit.mockImplementation(async (policy) => {
      if (policy === "uploadNetwork") throw limited();
    });
    const request = new Request(origin, {
      method: "POST", headers: { "content-type": "multipart/form-data; boundary=test" },
      body: "invalid form"
    });
    const response = await reportRoute(request, context);
    expect(response.status).toBe(429);
    expect(request.bodyUsed).toBe(false);
    expect(mocks.createFlagReportForBeach).not.toHaveBeenCalled();
  });

  it("applies the same upload budget to an administrator snapshot before reading the file", async () => {
    mocks.enforceRateLimit.mockImplementation(async (policy) => {
      if (policy === "uploadUser") throw limited();
    });
    const request = new Request(origin, {
      method: "POST", headers: { "content-type": "multipart/form-data; boundary=test" },
      body: "invalid form"
    });
    const response = await uploadSnapshotRoute(request, { params: Promise.resolve({ id: "camera" }) });
    expect(response.status).toBe(429);
    expect(mocks.enforceRateLimit).toHaveBeenCalledWith("uploadNetwork", "same-network");
    expect(mocks.enforceRateLimit).toHaveBeenCalledWith("uploadUser", "admin");
    expect(request.bodyUsed).toBe(false);
    expect(mocks.uploadCameraSnapshot).not.toHaveBeenCalled();
  });
});

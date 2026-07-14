import { describe, expect, it } from "vitest";
import { isSessionAuthorized } from "@/lib/admin/auth";
import type { AuthSession } from "@/lib/auth/session";

describe("admin role authorization", () => {
  it("blocks missing sessions and normal users", () => {
    expect(isSessionAuthorized(null)).toBe(false);
    expect(isSessionAuthorized(buildSession("normal_user"))).toBe(false);
  });

  it("allows moderator for moderation admin but not critical admin", () => {
    expect(isSessionAuthorized(buildSession("moderator"))).toBe(true);
    expect(
      isSessionAuthorized(buildSession("moderator"), { requireAdmin: true })
    ).toBe(false);
  });

  it("allows admin for critical admin", () => {
    expect(isSessionAuthorized(buildSession("admin"), { requireAdmin: true })).toBe(
      true
    );
  });

  it("blocks suspended accounts", () => {
    expect(isSessionAuthorized(buildSession("admin", "suspended"))).toBe(false);
  });
});

function buildSession(role: string, status = "active"): AuthSession {
  return {
    id: "session-1",
    expiresAt: new Date(Date.now() + 60_000),
    user: {
      id: "user-1",
      name: "User",
      email: "user@example.com",
      role: role as AuthSession["user"]["role"],
      status: status as AuthSession["user"]["status"],
      reputationScore: 0,
      verifiedType: null,
      isTrusted: false
    }
  };
}

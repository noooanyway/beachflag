import { describe, expect, it } from "vitest";
import {
  canAccessAdmin,
  canManageCriticalAdmin,
  canSubmitAuthenticatedReport,
  isVerifiedSourceRole,
  mapUserRoleToSourceType
} from "@/domain/auth/roles";

describe("auth roles", () => {
  it("maps roles to report source types", () => {
    expect(mapUserRoleToSourceType("normal_user")).toBe("normal_user");
    expect(mapUserRoleToSourceType("trusted_user")).toBe("trusted_user");
    expect(mapUserRoleToSourceType("lifeguard")).toBe("lifeguard");
    expect(mapUserRoleToSourceType("concessionaire")).toBe("concessionaire");
    expect(mapUserRoleToSourceType("municipality")).toBe("municipality");
    expect(mapUserRoleToSourceType("moderator")).toBe("trusted_user");
    expect(mapUserRoleToSourceType("admin")).toBe("admin");
  });

  it("separates moderator and admin permissions", () => {
    expect(canAccessAdmin("moderator")).toBe(true);
    expect(canAccessAdmin("normal_user")).toBe(false);
    expect(canManageCriticalAdmin("moderator")).toBe(false);
    expect(canManageCriticalAdmin("admin")).toBe(true);
  });

  it("knows verified source roles and suspended report blocks", () => {
    expect(isVerifiedSourceRole("lifeguard")).toBe(true);
    expect(isVerifiedSourceRole("trusted_user")).toBe(false);
    expect(canSubmitAuthenticatedReport("active")).toBe(true);
    expect(canSubmitAuthenticatedReport("pending_verification")).toBe(true);
    expect(canSubmitAuthenticatedReport("suspended")).toBe(false);
  });
});

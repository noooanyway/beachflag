import type { SourceType } from "@/domain/flags";

export const userRoles = [
  "normal_user",
  "trusted_user",
  "lifeguard",
  "concessionaire",
  "municipality",
  "moderator",
  "admin"
] as const;

export const userStatuses = [
  "active",
  "suspended",
  "pending_verification"
] as const;

export const verifiedTypes = [
  "lifeguard",
  "concessionaire",
  "municipality",
  "other"
] as const;

export type UserRole = (typeof userRoles)[number];
export type UserStatus = (typeof userStatuses)[number];
export type VerifiedType = (typeof verifiedTypes)[number];

export function mapUserRoleToSourceType(role: UserRole): SourceType {
  const mapping: Record<UserRole, SourceType> = {
    normal_user: "normal_user",
    trusted_user: "trusted_user",
    lifeguard: "lifeguard",
    concessionaire: "concessionaire",
    municipality: "municipality",
    moderator: "trusted_user",
    admin: "admin"
  };

  return mapping[role];
}

export function canAccessAdmin(role: UserRole | string | null | undefined) {
  return role === "admin" || role === "moderator";
}

export function canManageCriticalAdmin(role: UserRole | string | null | undefined) {
  return role === "admin";
}

export function canSubmitAuthenticatedReport(status: string | null | undefined) {
  return status === "active" || status === "pending_verification";
}

export function isVerifiedSourceRole(role: UserRole | string | null | undefined) {
  return (
    role === "lifeguard" ||
    role === "concessionaire" ||
    role === "municipality"
  );
}

export function formatUserRole(role: UserRole | string | null | undefined) {
  const labels: Record<UserRole, string> = {
    normal_user: "Utilizador normal",
    trusted_user: "Utilizador confiável",
    lifeguard: "Nadador-salvador",
    concessionaire: "Concessionário",
    municipality: "Município",
    moderator: "Moderador",
    admin: "Administrador"
  };

  return labels[role as UserRole] ?? "Utilizador";
}

export function formatUserStatus(status: UserStatus | string | null | undefined) {
  const labels: Record<UserStatus, string> = {
    active: "Ativa",
    suspended: "Conta suspensa",
    pending_verification: "A aguardar verificação"
  };

  return labels[status as UserStatus] ?? "Estado desconhecido";
}

export function formatVerifiedType(
  verifiedType: VerifiedType | string | null | undefined
) {
  const labels: Record<VerifiedType, string> = {
    lifeguard: "Nadador-salvador",
    concessionaire: "Concessionário",
    municipality: "Município",
    other: "Fonte verificada"
  };

  return verifiedType ? labels[verifiedType as VerifiedType] : "Sem verificação";
}

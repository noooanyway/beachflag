import {
  getConfidenceLabel,
  getFlagColorLabel,
  getFlagStateStatusLabel,
  type FlagColor,
  type FlagStateStatus,
  type SourceType
} from "@/domain/flags";

export function formatFlagColor(color: FlagColor | string | null | undefined) {
  return getFlagColorLabel((color ?? "unknown") as FlagColor);
}

export function formatFlagStateStatus(
  status: FlagStateStatus | string | null | undefined
) {
  return getFlagStateStatusLabel((status ?? "no_data") as FlagStateStatus);
}

export function formatConfidence(
  confidenceScore: number | null | undefined,
  status?: FlagStateStatus | string | null
) {
  return getConfidenceLabel(
    confidenceScore ?? 0,
    (status ?? undefined) as FlagStateStatus | undefined
  );
}

export function formatRelativeTime(
  value: Date | string | null | undefined,
  now = new Date()
): string {
  if (!value) {
    return "Sem dados recentes";
  }

  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Sem dados recentes";
  }

  const diffInMinutes = Math.max(
    0,
    Math.floor((now.getTime() - date.getTime()) / 60_000)
  );

  if (diffInMinutes < 1) {
    return "Atualizado agora";
  }

  if (diffInMinutes === 1) {
    return "Atualizada há 1 minuto";
  }

  if (diffInMinutes < 60) {
    return `Atualizada há ${diffInMinutes} minutos`;
  }

  const diffInHours = Math.floor(diffInMinutes / 60);

  if (diffInHours === 1) {
    return "Atualizada há 1 hora";
  }

  if (diffInHours < 24) {
    return `Atualizada há ${diffInHours} horas`;
  }

  const diffInDays = Math.floor(diffInHours / 24);

  return diffInDays === 1
    ? "Atualizada há 1 dia"
    : `Atualizada há ${diffInDays} dias`;
}

export function formatSourceType(sourceType: SourceType | string): string {
  const labels: Record<SourceType, string> = {
    normal_user_new: "Utilizador novo",
    normal_user: "Utilizador",
    trusted_user: "Utilizador de confiança",
    lifeguard: "Nadador-salvador",
    concessionaire: "Concessionário",
    municipality: "Município",
    admin: "Admin",
    camera_ml_low: "Câmara/ML baixa confiança",
    camera_ml_medium: "Câmara/ML média confiança",
    camera_ml_high: "Câmara/ML alta confiança",
    camera_manual: "Câmara manual",
    system: "Sistema"
  };

  return labels[sourceType as SourceType] ?? "Fonte desconhecida";
}

export function formatObservationOrigin(sourceType: SourceType | string): string {
  if (sourceType.toString().startsWith("camera_ml")) {
    return "Câmara/ML";
  }

  if (sourceType === "camera_manual") {
    return "Câmara";
  }

  return "Fonte humana";
}

export function formatReportCount(count: number | null | undefined): string {
  const safeCount = count ?? 0;

  return safeCount === 1
    ? "Com base em 1 observação recente"
    : `Com base em ${safeCount} observações recentes`;
}

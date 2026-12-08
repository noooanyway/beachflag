import type { ConfidenceStatus, FlagColor, FlagStateStatus } from "./types";

export const FLAG_COLOR_LABELS: Record<FlagColor, string> = {
  green: "Verde",
  yellow: "Amarela",
  red: "Vermelha",
  checkered: "Xadrez",
  blue: "Azul",
  no_flag_visible: "Sem bandeira visível",
  unknown: "Desconhecida"
};

export const FLAG_STATE_STATUS_LABELS: Record<FlagStateStatus, string> = {
  confirmed: "Confirmado",
  candidate: "A confirmar",
  conflict: "Conflito",
  low_confidence: "Confiança baixa",
  stale: "Sem dados recentes",
  no_data: "Sem dados",
  manually_overridden: "Definida manualmente"
};

export const CONFIDENCE_STATUS_LABELS: Record<ConfidenceStatus, string> = {
  high: "Alta",
  medium: "Média",
  low: "Baixa",
  confirming: "A confirmar",
  conflict: "Conflito",
  stale: "Sem dados recentes",
  no_data: "Sem dados"
};

export function getFlagColorLabel(color: FlagColor): string {
  return FLAG_COLOR_LABELS[color];
}

export function getFlagStateStatusLabel(status: FlagStateStatus): string {
  return FLAG_STATE_STATUS_LABELS[status];
}

export function getConfidenceLabel(
  confidenceScore: number,
  status?: FlagStateStatus
): string {
  if (status === "conflict") {
    return CONFIDENCE_STATUS_LABELS.conflict;
  }

  if (status === "stale") {
    return CONFIDENCE_STATUS_LABELS.stale;
  }

  if (status === "no_data") {
    return CONFIDENCE_STATUS_LABELS.no_data;
  }

  if (status === "candidate") {
    return CONFIDENCE_STATUS_LABELS.confirming;
  }

  if (status === "low_confidence") {
    return CONFIDENCE_STATUS_LABELS.low;
  }

  if (confidenceScore >= 0.75) {
    return CONFIDENCE_STATUS_LABELS.high;
  }

  if (confidenceScore >= 0.45) {
    return CONFIDENCE_STATUS_LABELS.medium;
  }

  return CONFIDENCE_STATUS_LABELS.low;
}

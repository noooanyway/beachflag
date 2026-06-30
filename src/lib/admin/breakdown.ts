import { formatFlagColor, formatFlagStateStatus } from "@/lib/ui/format";

interface BreakdownInput {
  status: string;
  scoresByColor?: Array<{
    color: string;
    score: number;
    reportCount: number;
  }>;
}

export function formatStateBreakdownReason(state: BreakdownInput | null) {
  if (!state) {
    return "Sem estado calculado.";
  }

  if (state.status === "manually_overridden") {
    return "Override manual ativo.";
  }

  if (state.status === "stale") {
    return "Dados antigos.";
  }

  if (state.status === "conflict") {
    const [first, second] = state.scoresByColor ?? [];

    if (first && second) {
      return `Conflito entre ${formatFlagColor(first.color)} e ${formatFlagColor(
        second.color
      )}.`;
    }

    return "Conflito entre cores com scores próximos.";
  }

  if (state.status === "confirmed") {
    return "Cor vencedora com margem suficiente.";
  }

  if (state.status === "candidate") {
    return "Mudança candidata ainda a confirmar.";
  }

  return formatFlagStateStatus(state.status);
}

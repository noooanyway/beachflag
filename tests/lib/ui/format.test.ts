import { describe, expect, it } from "vitest";
import {
  formatConfidence,
  formatFlagColor,
  formatFlagStateStatus,
  formatObservationOrigin,
  formatRelativeTime,
  formatReportCount,
  formatSourceType
} from "@/lib/ui/format";

describe("public UI formatters", () => {
  const now = new Date("2026-06-30T12:00:00.000Z");

  it("formats public flag and state labels in PT-PT", () => {
    expect(formatFlagColor("yellow")).toBe("Amarela");
    expect(formatFlagColor("no_flag_visible")).toBe("Sem bandeira visível");
    expect(formatFlagStateStatus("confirmed")).toBe("Confirmado");
    expect(formatFlagStateStatus("candidate")).toBe("A confirmar");
    expect(formatConfidence(0.8)).toBe("Alta");
  });

  it("formats relative update timestamps", () => {
    expect(formatRelativeTime(now, now)).toBe("Atualizado agora");
    expect(formatRelativeTime(minutesAgo(1), now)).toBe(
      "Atualizada há 1 minuto"
    );
    expect(formatRelativeTime(minutesAgo(8), now)).toBe(
      "Atualizada há 8 minutos"
    );
  });

  it("formats source type and observation origin", () => {
    expect(formatSourceType("lifeguard")).toBe("Nadador-salvador");
    expect(formatObservationOrigin("camera_ml_high")).toBe("Câmara/ML");
    expect(formatObservationOrigin("normal_user")).toBe("Fonte humana");
  });

  it("formats report counts", () => {
    expect(formatReportCount(1)).toBe("Com base em 1 observação recente");
    expect(formatReportCount(5)).toBe("Com base em 5 observações recentes");
  });

  function minutesAgo(minutes: number): Date {
    return new Date(now.getTime() - minutes * 60_000);
  }
});

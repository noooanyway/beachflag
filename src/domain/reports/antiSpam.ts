import type { FlagColor } from "@/domain/flags";

export interface AntiSpamReport {
  beachId: string;
  sourceId: string;
  color: FlagColor;
  reportedAt: Date;
}

export interface AntiSpamInput {
  beachId: string;
  sourceId: string;
  color: FlagColor;
  now: Date;
}

export type AntiSpamDecision =
  | { allowed: true }
  | { allowed: false; code: "duplicate_report" | "hourly_limit"; message: string };

const DUPLICATE_COOLDOWN_MINUTES = 20;
const HOURLY_REPORT_LIMIT = 10;

export function evaluateReportAntiSpam(
  input: AntiSpamInput,
  recentReports: AntiSpamReport[]
): AntiSpamDecision {
  const reportsForSource = recentReports.filter(
    (report) =>
      report.beachId === input.beachId && report.sourceId === input.sourceId
  );

  const duplicateReport = reportsForSource.find(
    (report) =>
      report.color === input.color &&
      minutesBetween(report.reportedAt, input.now) < DUPLICATE_COOLDOWN_MINUTES
  );

  if (duplicateReport) {
    return {
      allowed: false,
      code: "duplicate_report",
      message:
        "A mesma fonte não pode repetir a mesma bandeira para esta praia em menos de 20 minutos."
    };
  }

  const reportsInLastHour = reportsForSource.filter(
    (report) => minutesBetween(report.reportedAt, input.now) < 60
  );

  if (reportsInLastHour.length >= HOURLY_REPORT_LIMIT) {
    return {
      allowed: false,
      code: "hourly_limit",
      message:
        "A mesma fonte não pode criar mais de 10 reports por hora para esta praia."
    };
  }

  return { allowed: true };
}

function minutesBetween(from: Date, to: Date): number {
  return Math.max(0, (to.getTime() - from.getTime()) / 60_000);
}

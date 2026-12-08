import { canConfirmReport, selectLatestReports, VERIFIED_SOURCE_TYPES } from "@/domain/flags/scoring";
import type { CalculatedFlagState, FlagColor, FlagReportInput } from "@/domain/flags/types";

export function planConsensusRewards(reports: FlagReportInput[], state: CalculatedFlagState,
  previousColor: FlagColor | null, now: Date) {
  if (state.status !== "confirmed") return [];
  const recent = selectLatestReports(reports, now).filter((report) =>
    now.getTime() - report.reportedAt.getTime() <= 10 * 60_000 &&
    (report.reportConfidence ?? 1) >= 0.8 && canConfirmReport(report, now)
  );
  const verified = recent.filter((report) => VERIFIED_SOURCE_TYPES.has(report.sourceType));
  if (!verified.length || verified.some((report) => report.color !== state.color)) return [];
  const anchor = verified.sort((a, b) => b.reportedAt.getTime() - a.reportedAt.getTime() || (a.id ?? "").localeCompare(b.id ?? ""))[0];
  if (!anchor.id) return [];
  return recent.filter((report) => report.id && report.sourceId?.startsWith("user:") &&
    ["normal_user", "trusted_user"].includes(report.sourceType) && report.color === state.color &&
    report.distanceMeters !== null && report.distanceMeters !== undefined && report.distanceMeters <= 500 &&
    report.reportedAt <= anchor.reportedAt && report.sourceId !== anchor.sourceId
  ).map((report) => ({
    reportId: report.id!, userId: report.sourceId!.slice(5), anchorId: anchor.id!,
    dedupKey: `consensus:${report.sourceId}:${Math.floor(anchor.reportedAt.getTime() / (30 * 60_000))}`,
    type: previousColor && previousColor !== state.color ? "report_helped_change" as const : "report_confirmed" as const
  }));
}

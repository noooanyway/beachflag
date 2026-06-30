import { describe, expect, it } from "vitest";
import { evaluateReportAntiSpam, type AntiSpamReport } from "@/domain/reports/antiSpam";

describe("report anti-spam", () => {
  const now = new Date("2026-06-30T12:00:00.000Z");

  it("blocks the same source repeating the same color within 20 minutes", () => {
    const decision = evaluateReportAntiSpam(
      {
        beachId: "beach-1",
        sourceId: "source-1",
        color: "green",
        now
      },
      [
        report({
          color: "green",
          reportedAt: minutesAgo(10)
        })
      ]
    );

    expect(decision).toMatchObject({
      allowed: false,
      code: "duplicate_report"
    });
  });

  it("allows the same source to report a different color before cooldown", () => {
    const decision = evaluateReportAntiSpam(
      {
        beachId: "beach-1",
        sourceId: "source-1",
        color: "red",
        now
      },
      [
        report({
          color: "green",
          reportedAt: minutesAgo(10)
        })
      ]
    );

    expect(decision).toEqual({ allowed: true });
  });

  it("blocks more than 10 reports per hour for the same source and beach", () => {
    const previousReports = Array.from({ length: 10 }, (_, index) =>
      report({
        color: index % 2 === 0 ? "green" : "yellow",
        reportedAt: minutesAgo(index + 1)
      })
    );
    const decision = evaluateReportAntiSpam(
      {
        beachId: "beach-1",
        sourceId: "source-1",
        color: "red",
        now
      },
      previousReports
    );

    expect(decision).toMatchObject({
      allowed: false,
      code: "hourly_limit"
    });
  });

  function report(overrides: Partial<AntiSpamReport>): AntiSpamReport {
    return {
      beachId: "beach-1",
      sourceId: "source-1",
      color: "green",
      reportedAt: minutesAgo(5),
      ...overrides
    };
  }

  function minutesAgo(minutes: number): Date {
    return new Date(now.getTime() - minutes * 60_000);
  }
});

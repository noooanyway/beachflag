import { describe, expect, it } from "vitest";
import { calculateFlagState, type FlagReportInput } from "@/domain/flags";
import { planConsensusRewards } from "@/domain/reputation/consensus";
const now = new Date("2026-12-08T12:00:00Z");
const observer: FlagReportInput = { id: "report", sourceId: "user:observer", sourceType: "normal_user", color: "red", reportedAt: new Date(now.getTime() - 60_000), distanceMeters: 100 };
const official: FlagReportInput = { id: "reference", sourceId: "user:lifeguard", sourceType: "lifeguard", color: "red", reportedAt: now, distanceMeters: 100 };
function plan(reports: FlagReportInput[], previous: "green" | null = null) {
  return planConsensusRewards(reports, calculateFlagState(reports, { now }), previous, now);
}
describe("verified consensus rewards", () => {
  it("rewards a preceding nearby observation, with more points for helping change colour", () => {
    expect(plan([observer, official])).toMatchObject([{ userId: "observer", reportId: "report", type: "report_confirmed", anchorId: "reference" }]);
    expect(plan([observer, official], "green")[0].type).toBe("report_helped_change");
  });
  it("does not reward mutual agreement without independent verified evidence", () => {
    expect(plan([observer, { ...observer, id: "other", sourceId: "user:other" }])).toEqual([]);
    expect(plan([observer, { ...official, confirmationEligible: false }])).toEqual([]);
    expect(plan([observer, { ...official, sourceId: observer.sourceId }])).toEqual([]);
  });
  it("does not reward copying after the verified source or observations without proximity", () => {
    expect(plan([{ ...observer, reportedAt: new Date(now.getTime() + 1) }, official])).toEqual([]);
    expect(plan([{ ...observer, distanceMeters: null }, official])).toEqual([]);
    expect(plan([{ ...observer, distanceMeters: 501 }, official])).toEqual([]);
    expect(plan([{ ...observer, reportedAt: new Date(now.getTime() - 11 * 60_000) }, official])).toEqual([]);
  });
  it("withholds rewards when verified sources disagree and ignores repeated old reports", () => {
    expect(plan([observer, official, { ...official, id: "contrary", sourceId: "user:other", color: "green", sourceType: "admin" }])).toEqual([]);
    expect(plan([{ ...observer, id: "old" }, observer, official])).toHaveLength(1);
  });
});

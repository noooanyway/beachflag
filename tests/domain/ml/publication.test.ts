import { describe, expect, it } from "vitest";
import { visionPublicationIssues } from "@/domain/ml/publication";

const camera = { isActive: true, catalogueStatus: "validated", flagVisibility: "visible", usagePermission: "allowed" };
const now = new Date("2026-12-09T12:00:00Z");
describe("ML publication boundary", () => {
  it("accepts a recent identified observation from an approved camera", () => {
    expect(visionPublicationIssues(camera, { modelVersion: "flag-v1", observedAt: now }, now)).toEqual([]);
  });
  it.each([{ isActive: false }, { catalogueStatus: "candidate" }, { flagVisibility: "unknown" }, { usagePermission: "unknown" }])("rejects an unready camera %j", (change) => {
    expect(visionPublicationIssues({ ...camera, ...change }, { modelVersion: "flag-v1" }, now).length).toBeGreaterThan(0);
  });
  it.each([{ modelVersion: "mock-v1" }, { modelVersion: "demo-v1" }, { modelVersion: "flag-v1", rawPayload: { simulated: true } }])("does not publish simulated results %j", (input) => {
    expect(visionPublicationIssues(camera, input, now).join(" ")).toContain("Simulações");
  });
  it("requires a model version and rejects stale or future timestamps", () => {
    expect(visionPublicationIssues(camera, {}, now)).toHaveLength(2);
    expect(visionPublicationIssues(camera, { modelVersion: "flag-v1" }, now).join(" ")).toContain("hora de captação");
    for (const offset of [-121_000, 61_000]) expect(visionPublicationIssues(camera, { modelVersion: "flag-v1", observedAt: new Date(now.getTime() + offset) }, now)).toHaveLength(1);
  });
});

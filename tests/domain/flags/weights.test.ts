import { describe, expect, it } from "vitest";
import {
  getDistanceWeight,
  getEvidenceWeight,
  getSourceWeight,
  getTimeWeight,
  SOURCE_WEIGHTS
} from "@/domain/flags";

describe("flag weights", () => {
  const now = new Date("2026-06-30T12:00:00.000Z");

  it("returns the configured source weights", () => {
    expect(getSourceWeight("normal_user_new")).toBe(0.4);
    expect(getSourceWeight("normal_user")).toBe(0.7);
    expect(getSourceWeight("trusted_user")).toBe(1.5);
    expect(getSourceWeight("lifeguard")).toBe(3);
    expect(getSourceWeight("concessionaire")).toBe(3);
    expect(getSourceWeight("municipality")).toBe(3);
    expect(getSourceWeight("admin")).toBe(10);
    expect(getSourceWeight("camera_ml_low")).toBe(0.4);
    expect(getSourceWeight("camera_ml_medium")).toBe(0.8);
    expect(getSourceWeight("camera_ml_high")).toBe(1.2);
    expect(getSourceWeight("camera_manual")).toBe(1.5);
    expect(getSourceWeight("system")).toBe(1);
    expect(Object.keys(SOURCE_WEIGHTS)).toHaveLength(12);
  });

  it("returns the correct time weights for every interval", () => {
    expect(getTimeWeight(minutesAgo(5, now), now)).toBe(1);
    expect(getTimeWeight(minutesAgo(10, now), now)).toBe(1);
    expect(getTimeWeight(minutesAgo(20, now), now)).toBe(0.7);
    expect(getTimeWeight(minutesAgo(30, now), now)).toBe(0.7);
    expect(getTimeWeight(minutesAgo(45, now), now)).toBe(0.3);
    expect(getTimeWeight(minutesAgo(60, now), now)).toBe(0.3);
    expect(getTimeWeight(minutesAgo(90, now), now)).toBe(0.1);
    expect(getTimeWeight(minutesAgo(120, now), now)).toBe(0.1);
    expect(getTimeWeight(minutesAgo(121, now), now)).toBe(0.02);
  });

  it("returns the correct distance weights", () => {
    expect(getDistanceWeight(undefined)).toBe(0.4);
    expect(getDistanceWeight(null)).toBe(0.4);
    expect(getDistanceWeight(100)).toBe(1);
    expect(getDistanceWeight(500)).toBe(1);
    expect(getDistanceWeight(1_000)).toBe(0.6);
    expect(getDistanceWeight(2_000)).toBe(0.6);
    expect(getDistanceWeight(2_001)).toBe(0.2);
  });

  it("returns the correct evidence weights", () => {
    expect(getEvidenceWeight("none")).toBe(1);
    expect(getEvidenceWeight("photo")).toBe(1.4);
    expect(getEvidenceWeight("photo_validated")).toBe(2);
    expect(getEvidenceWeight()).toBe(1);
  });
});

function minutesAgo(minutes: number, now: Date): Date {
  return new Date(now.getTime() - minutes * 60_000);
}

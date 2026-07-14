import { describe, expect, it } from "vitest";
import { buildReportLocationPayload } from "@/lib/geo/report-location";

describe("report location payload", () => {
  it("returns undefined without user location", () => {
    expect(
      buildReportLocationPayload(null, {
        latitude: 38.6796,
        longitude: -9.3376
      })
    ).toBeUndefined();
  });

  it("builds location payload with distance and accuracy", () => {
    const payload = buildReportLocationPayload(
      {
        latitude: 38.6796,
        longitude: -9.3376,
        accuracy: 25
      },
      {
        latitude: 38.6796,
        longitude: -9.3376
      }
    );

    expect(payload).toEqual({
      latitude: 38.6796,
      longitude: -9.3376,
      accuracy: 25,
      distanceMeters: 0
    });
  });
});

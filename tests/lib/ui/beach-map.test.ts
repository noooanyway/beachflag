import { describe, expect, it } from "vitest";
import { beachMarkerTone, beachRegion } from "@/lib/ui/beach-map";
import { serializePublicState } from "@/lib/ui/serialization";

describe("map regions and flag presentation", () => {
  it("separates the mainland, Azores and Madeira", () => {
    expect(beachRegion({ latitude: 38.7, longitude: -9.3 })).toBe("continent");
    expect(beachRegion({ latitude: 37.7, longitude: -25.6 })).toBe("azores");
    expect(beachRegion({ latitude: 33.05, longitude: -16.3 })).toBe("madeira");
  });

  it("does not display an old green flag or a conflict as a current green flag", () => {
    const state = (status: string) => serializePublicState({ status, currentColor: "green" });
    expect(beachMarkerTone(state("stale"))).toBe("unknown");
    expect(beachMarkerTone(state("candidate"))).toBe("uncertain");
    expect(beachMarkerTone(state("conflict"))).toBe("uncertain");
    expect(beachMarkerTone(state("confirmed"))).toBe("green");
    expect(beachMarkerTone(null)).toBe("unknown");
  });
});

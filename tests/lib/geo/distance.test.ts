import { describe, expect, it } from "vitest";
import { calculateDistanceMeters, formatDistance } from "@/lib/geo/distance";

describe("geo distance", () => {
  it("calculates approximate distance between Portuguese beach coordinates", () => {
    const distance = calculateDistanceMeters(
      { latitude: 38.6796, longitude: -9.3376 },
      { latitude: 38.6413, longitude: -9.2384 }
    );

    expect(distance).toBeGreaterThan(9_000);
    expect(distance).toBeLessThan(11_000);
  });

  it("formats distance in metres and kilometres", () => {
    expect(formatDistance(450)).toBe("450 m");
    expect(formatDistance(1_250)).toBe("1.3 km");
    expect(formatDistance(null)).toBe("Distância indisponível");
  });
});

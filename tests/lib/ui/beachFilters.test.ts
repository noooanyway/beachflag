import { describe, expect, it } from "vitest";
import {
  filterAndSortBeaches,
  getBeachDistanceMeters,
  getUniqueMunicipalities
} from "@/lib/ui/beachFilters";

const beaches = [
  {
    name: "Carcavelos",
    municipality: "Cascais",
    latitude: 38.6796,
    longitude: -9.3376,
    currentState: {
      status: "confirmed",
      calculatedAt: "2026-07-14T10:00:00.000Z"
    }
  },
  {
    name: "Matosinhos",
    municipality: "Matosinhos",
    latitude: 41.1756,
    longitude: -8.6928,
    currentState: {
      status: "conflict",
      calculatedAt: "2026-07-14T11:00:00.000Z"
    }
  },
  {
    name: "Guincho",
    municipality: "Cascais",
    latitude: 38.7312,
    longitude: -9.4732,
    currentState: {
      status: "stale",
      calculatedAt: "2026-07-14T09:00:00.000Z"
    }
  }
];

describe("beach filters", () => {
  it("filters by name, municipality and status", () => {
    expect(filterAndSortBeaches(beaches, { query: "carca" })).toHaveLength(1);
    expect(
      filterAndSortBeaches(beaches, { municipality: "Cascais" }).map(
        (beach) => beach.name
      )
    ).toEqual(["Carcavelos", "Guincho"]);
    expect(filterAndSortBeaches(beaches, { status: "conflict" })).toHaveLength(1);
  });

  it("sorts by name", () => {
    expect(
      filterAndSortBeaches(beaches, { sortBy: "name" }).map((beach) => beach.name)
    ).toEqual(["Carcavelos", "Guincho", "Matosinhos"]);
  });

  it("sorts by distance when location is available", () => {
    expect(
      filterAndSortBeaches(beaches, {
        sortBy: "distance",
        userLocation: { latitude: 41.18, longitude: -8.69 }
      }).map((beach) => beach.name)
    ).toEqual(["Matosinhos", "Guincho", "Carcavelos"]);
  });

  it("collects unique municipalities and calculates beach distance", () => {
    expect(getUniqueMunicipalities(beaches)).toEqual(["Cascais", "Matosinhos"]);
    expect(
      getBeachDistanceMeters(beaches[0], {
        latitude: 38.6796,
        longitude: -9.3376
      })
    ).toBe(0);
  });

  it("combines local and imported municipalities regardless of case or accents", () => {
    const mixed = [
      { ...beaches[0], municipality: "Nazaré" },
      { ...beaches[1], municipality: "NAZARÉ" },
      { ...beaches[2], municipality: "Porto" }
    ];
    expect(getUniqueMunicipalities(mixed)).toEqual(["Nazaré", "Porto"]);
    expect(filterAndSortBeaches(mixed, { municipality: "NAZARE" })).toHaveLength(2);
  });
});

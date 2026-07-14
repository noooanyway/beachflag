import { beforeEach, describe, expect, it } from "vitest";
import {
  isFavoriteBeachId,
  readFavoriteBeachIds,
  toggleFavoriteBeachId,
  writeFavoriteBeachIds
} from "@/lib/favorites/beachFavorites";

describe("beach favorites", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("stores and reads favorite beach ids", () => {
    writeFavoriteBeachIds(window.localStorage, ["beach-1", "beach-2"]);

    expect(readFavoriteBeachIds(window.localStorage)).toEqual([
      "beach-1",
      "beach-2"
    ]);
  });

  it("toggles favorite ids", () => {
    expect(toggleFavoriteBeachId(window.localStorage, "beach-1")).toEqual([
      "beach-1"
    ]);
    expect(isFavoriteBeachId(window.localStorage, "beach-1")).toBe(true);
    expect(toggleFavoriteBeachId(window.localStorage, "beach-1")).toEqual([]);
  });

  it("recovers from invalid storage", () => {
    window.localStorage.setItem("beachflag.favoriteBeachIds", "{invalid");

    expect(readFavoriteBeachIds(window.localStorage)).toEqual([]);
  });
});

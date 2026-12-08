import { describe, expect, it } from "vitest";
import { mapInBatches } from "@/lib/db/batches";
describe("bounded state recalculation concurrency", () => {
  it("keeps database work bounded and preserves input order", async () => {
    let active = 0, maximum = 0;
    const values = Array.from({ length: 57 }, (_, i) => i);
    const result = await mapInBatches(values, async (value) => {
      active++; maximum = Math.max(active, maximum);
      await Promise.resolve(); await Promise.resolve(); active--;
      return value * 2;
    });
    expect(maximum).toBe(4);
    expect(active).toBe(0);
    expect(result).toEqual(values.map((value) => value * 2));
  });
});

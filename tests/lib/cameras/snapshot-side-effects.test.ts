import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("camera snapshot side effects", () => {
  it("does not create FlagReport or MLObservation automatically", () => {
    const serviceSource = readFileSync("src/lib/db/cameras.ts", "utf8");

    expect(serviceSource).not.toContain("flagReport.create");
    expect(serviceSource).not.toContain("mLObservation.create");
    expect(serviceSource).not.toContain("mlObservation.create");
  });
});

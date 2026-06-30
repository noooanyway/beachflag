import { describe, expect, it } from "vitest";
import { storeEvidencePhoto } from "@/lib/evidence/storage";

describe("evidence storage validation", () => {
  it("returns validation errors before storing invalid files", async () => {
    const file = new File(["not an image"], "test.txt", {
      type: "text/plain"
    });
    const result = await storeEvidencePhoto(file);

    expect(result.validation.valid).toBe(false);
    expect(result.fileUrl).toBe("");
  });
});

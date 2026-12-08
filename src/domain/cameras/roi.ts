import { z } from "zod";

export const roiMetadataSchema = z
  .record(z.string(), z.unknown())
  .refine((value) => !Array.isArray(value), "A metadata ROI tem de ser um objeto JSON.");

export function parseOptionalRoiMetadata(input: unknown) {
  if (input === undefined || input === null || input === "") {
    return null;
  }

  if (typeof input === "object" && !Array.isArray(input)) {
    return roiMetadataSchema.parse(input);
  }

  if (typeof input !== "string") {
    throw new Error("A metadata ROI tem de ser JSON válido.");
  }

  try {
    const parsed = JSON.parse(input) as unknown;
    return roiMetadataSchema.parse(parsed);
  } catch {
    throw new Error("A metadata ROI tem de ser JSON válido.");
  }
}

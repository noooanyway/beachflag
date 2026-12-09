import { z } from "zod";

export const normalizedFlagRoiSchema = z.object({
  coordinateSystem: z.literal("normalized"),
  x: z.number().min(0).max(1), y: z.number().min(0).max(1),
  width: z.number().gt(0).max(1), height: z.number().gt(0).max(1),
}).passthrough().refine((roi) => roi.x + roi.width <= 1 && roi.y + roi.height <= 1,
  "A zona da bandeira tem de ficar dentro da imagem (coordenadas entre 0 e 1).");

export const roiMetadataSchema = z
  .record(z.string(), z.unknown())
  .refine((value) => !Array.isArray(value), "A metadata ROI tem de ser um objeto JSON.")
  .refine((value) => value.coordinateSystem === undefined || normalizedFlagRoiSchema.safeParse(value).success,
    "Usa coordinateSystem normalized com x, y, width e height entre 0 e 1, dentro da imagem.");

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

import { z } from "zod";
import { BEACH_WATER_CATEGORIES } from "@/domain/beaches/visibility";

export const flagColorSchema = z.enum([
  "green",
  "yellow",
  "red",
  "checkered",
  "blue",
  "no_flag_visible",
  "unknown"
]);

export const sourceTypeSchema = z.enum([
  "normal_user_new",
  "normal_user",
  "trusted_user",
  "lifeguard",
  "concessionaire",
  "municipality",
  "admin",
  "camera_ml_low",
  "camera_ml_medium",
  "camera_ml_high",
  "camera_manual",
  "system"
]);

export const evidenceSchema = z.enum(["none", "photo", "photo_validated"]);

export const createBeachSchema = z.object({
  waterCategory: z.enum(BEACH_WATER_CATEGORIES).default("unknown"),
  name: z.string().trim().min(2).max(120),
  municipality: z.string().trim().min(2).max(120).optional(),
  country: z.string().trim().min(2).max(80).default("Portugal"),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180)
});

export const createFlagReportSchema = z.object({
  color: flagColorSchema,
  sourceType: sourceTypeSchema,
  sourceId: z.string().trim().min(1).max(160).optional(),
  anonymousUserKey: z.string().trim().min(1).max(160).optional(),
  reportedAt: z.coerce.date().optional(),
  location: z
    .object({
      latitude: z.number().min(-90).max(90).optional(),
      longitude: z.number().min(-180).max(180).optional(),
      distanceMeters: z.number().min(0).optional()
    })
    .optional(),
  confidence: z.number().min(0).max(1).default(1),
  evidence: evidenceSchema.default("none"),
  photoUrl: z.string().url().optional(),
  metadata: z.record(z.string(), z.unknown()).optional()
});

export const createMLObservationSchema = z.object({
  cameraId: z.string().trim().min(1),
  beachId: z.string().trim().min(1),
  predictedColor: flagColorSchema,
  confidence: z.number().min(0).max(1),
  frameUrl: z.string().url().optional(),
  modelVersion: z.string().trim().min(1).max(120).optional(),
  observedAt: z.coerce.date().optional(),
  rawPayload: z.record(z.string(), z.unknown()).optional()
});

export const recalculateBeachStateSchema = z.object({
  now: z.coerce.date().optional()
});

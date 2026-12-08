import { z } from "zod";
import { flagColorSchema } from "@/domain/flags/validation";

export const adminBeachStatusSchema = z.enum(["active", "inactive"]);
export const cameraModeSchema = z.enum(["fixed", "cyclic", "rotating", "unknown"]);
export const cameraSnapshotUsabilityStatusSchema = z.enum([
  "pending",
  "usable",
  "unusable"
]);

const optionalUrlSchema = z
  .string()
  .trim()
  .url()
  .or(z.literal(""))
  .nullable()
  .optional()
  .transform((value) => (value === "" || value === null ? null : value));

const optionalNotesSchema = z
  .string()
  .trim()
  .max(1000)
  .or(z.literal(""))
  .nullable()
  .optional()
  .transform((value) => (value === "" || value === null ? null : value));

const optionalJsonObjectSchema = z
  .record(z.string(), z.unknown())
  .nullable()
  .optional();

export const createAdminBeachSchema = z.object({
  name: z.string().trim().min(2).max(120),
  municipality: z.string().trim().min(2).max(120).nullable().optional(),
  country: z.string().trim().min(2).max(80).default("Portugal"),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  hasLifeguard: z.boolean().default(false),
  status: adminBeachStatusSchema.default("active")
});

export const updateAdminBeachSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  municipality: z.string().trim().min(2).max(120).nullable().optional(),
  country: z.string().trim().min(2).max(80).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  hasLifeguard: z.boolean().optional(),
  status: adminBeachStatusSchema.optional()
});

export const createAdminOverrideSchema = z.object({
  color: flagColorSchema,
  reason: z.string().trim().min(3).max(300),
  durationMinutes: z.number().int().min(5).max(120).default(60)
});

export const rejectFlagReportSchema = z.object({
  reason: z.string().trim().min(3).max(300)
});

export const rejectPhotoEvidenceSchema = z.object({
  reason: z.string().trim().min(3).max(300)
});

export const adminReportsFilterSchema = z.object({
  beachId: z.string().trim().min(1).optional(),
  color: flagColorSchema.optional(),
  sourceType: z.string().trim().min(1).optional(),
  last24h: z.coerce.boolean().default(true),
  limit: z.coerce.number().int().min(1).max(200).default(100)
});

export const updateSourceTrustSchema = z.object({
  trusted: z.boolean()
});

export const createAdminCameraSchema = z.object({
  beachId: z.string().trim().min(1),
  name: z.string().trim().min(2).max(120),
  provider: z.string().trim().max(120).nullable().optional(),
  snapshotUrl: optionalUrlSchema,
  streamUrl: optionalUrlSchema,
  mode: cameraModeSchema.default("unknown"),
  isActive: z.boolean().default(true),
  notes: optionalNotesSchema,
  roiMetadata: optionalJsonObjectSchema
});

export const updateAdminCameraSchema = z.object({
  beachId: z.string().trim().min(1).optional(),
  name: z.string().trim().min(2).max(120).optional(),
  provider: z.string().trim().max(120).nullable().optional(),
  snapshotUrl: optionalUrlSchema,
  streamUrl: optionalUrlSchema,
  mode: cameraModeSchema.optional(),
  isActive: z.boolean().optional(),
  notes: optionalNotesSchema,
  roiMetadata: optionalJsonObjectSchema
});

export const updateCameraSnapshotSchema = z.object({
  usabilityStatus: cameraSnapshotUsabilityStatusSchema.optional(),
  observedFlagColor: flagColorSchema.nullable().optional(),
  notes: optionalNotesSchema,
  roiMetadata: optionalJsonObjectSchema
});

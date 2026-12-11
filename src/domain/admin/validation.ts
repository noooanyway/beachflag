import { z } from "zod";
import { flagColorSchema } from "@/domain/flags/validation";
import { cameraCatalogueIssues } from "@/domain/cameras/catalogue";
import { roiMetadataSchema } from "@/domain/cameras/roi";
import { cameraLocationFields, cameraLocationSchema } from "@/domain/cameras/location";
import { BEACH_WATER_CATEGORIES } from "@/domain/beaches/visibility";

export const adminBeachStatusSchema = z.enum(["active", "inactive"]);
export const cameraModeSchema = z.enum(["fixed", "cyclic", "rotating", "unknown"]);
export const cameraSnapshotUsabilityStatusSchema = z.enum([
  "pending",
  "usable",
  "unusable"
]);

const optionalNotesSchema = z
  .string()
  .trim()
  .max(1000)
  .or(z.literal(""))
  .nullable()
  .optional()
  .transform((value) => (value === "" || value === null ? null : value));

const optionalJsonObjectSchema = roiMetadataSchema
  .nullable()
  .optional();

export const createAdminBeachSchema = z.object({
  waterCategory: z.enum(BEACH_WATER_CATEGORIES).default("unknown"),
  name: z.string().trim().min(2).max(120),
  municipality: z.string().trim().min(2).max(120).nullable().optional(),
  country: z.string().trim().min(2).max(80).default("Portugal"),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  hasLifeguard: z.boolean().default(false),
  status: adminBeachStatusSchema.default("active")
});

export const updateAdminBeachSchema = z.object({
  waterCategory: z.enum(BEACH_WATER_CATEGORIES).optional(),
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

const cameraUrlSchema = z.string().trim().max(2048).url()
  .refine((value) => { try { const url = new URL(value); return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password; } catch { return false; } }, "Usa uma ligação HTTP/HTTPS sem credenciais incorporadas.")
  .or(z.literal("")).nullable().optional().transform((value) => value ? new URL(value).toString() : value === undefined ? undefined : null);
export const cameraCatalogueStatusSchema = z.enum(["candidate", "reviewing", "validated", "discarded"]);
export const cameraFlagVisibilitySchema = z.enum(["unknown", "visible", "not_visible"]);
export const cameraUsagePermissionSchema = z.enum(["unknown", "allowed", "denied"]);

export const createAdminCameraSchema = z.object({
  publicPlaybackEnabled: z.boolean().default(false),
  ...cameraLocationFields,
  beachId: z.string().trim().min(1),
  name: z.string().trim().min(2).max(120),
  provider: z.string().trim().max(120).nullable().optional(),
  sourcePageUrl: cameraUrlSchema,
  catalogueStatus: cameraCatalogueStatusSchema.default("candidate"),
  flagVisibility: cameraFlagVisibilitySchema.default("unknown"),
  usagePermission: cameraUsagePermissionSchema.default("unknown"),
  snapshotUrl: cameraUrlSchema,
  streamUrl: cameraUrlSchema,
  mode: cameraModeSchema.default("unknown"),
  isActive: z.boolean().default(false),
  notes: optionalNotesSchema,
  roiMetadata: optionalJsonObjectSchema
}).superRefine((camera, context) => {
  if (!cameraLocationSchema.safeParse(camera).success) context.addIssue({ code: "custom", message: "Indica latitude e longitude em conjunto antes de confirmar a posição." });
  for (const message of cameraCatalogueIssues(camera)) context.addIssue({ code: "custom", message });
});

export const updateAdminCameraSchema = z.object({
  publicPlaybackEnabled: z.boolean().optional(),
  ...cameraLocationFields,
  beachId: z.string().trim().min(1).optional(),
  name: z.string().trim().min(2).max(120).optional(),
  provider: z.string().trim().max(120).nullable().optional(),
  sourcePageUrl: cameraUrlSchema,
  catalogueStatus: cameraCatalogueStatusSchema.optional(),
  flagVisibility: cameraFlagVisibilitySchema.optional(),
  usagePermission: cameraUsagePermissionSchema.optional(),
  snapshotUrl: cameraUrlSchema,
  streamUrl: cameraUrlSchema,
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

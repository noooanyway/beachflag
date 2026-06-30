import { z } from "zod";
import { flagColorSchema } from "@/domain/flags/validation";

export const adminBeachStatusSchema = z.enum(["active", "inactive"]);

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

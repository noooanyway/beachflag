import { z } from "zod";
import {
  moderationPriorities,
  moderationQueueStatuses,
  moderationQueueTypes
} from "./moderation";
import { reputationEventPoints } from "./reputation";

export const moderationQueueTypeSchema = z.enum(moderationQueueTypes);
export const moderationQueueStatusSchema = z.enum(moderationQueueStatuses);
export const moderationPrioritySchema = z.enum(moderationPriorities);
export const reputationEventTypeSchema = z.enum(
  Object.keys(reputationEventPoints) as [
    keyof typeof reputationEventPoints,
    ...(keyof typeof reputationEventPoints)[]
  ]
);

export const moderationFilterSchema = z.object({
  type: moderationQueueTypeSchema.optional(),
  status: moderationQueueStatusSchema.default("open"),
  priority: moderationPrioritySchema.optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100)
});

export const updateModerationQueueItemSchema = z.object({
  status: moderationQueueStatusSchema.optional(),
  priority: moderationPrioritySchema.optional(),
  assignedToUserId: z.string().trim().min(1).nullable().optional(),
  resolutionNote: z.string().trim().max(500).optional()
});

export const createModerationQueueItemSchema = z.object({
  type: moderationQueueTypeSchema,
  beachId: z.string().trim().min(1).optional(),
  userId: z.string().trim().min(1).optional(),
  flagReportId: z.string().trim().min(1).optional(),
  photoEvidenceId: z.string().trim().min(1).optional(),
  priority: moderationPrioritySchema.default("medium"),
  reason: z.string().trim().min(3).max(500),
  metadata: z.record(z.string(), z.unknown()).optional()
});

export const reputationAdjustmentSchema = z.object({
  points: z.coerce.number().int().min(-50).max(50),
  reason: z.string().trim().min(3).max(500)
});

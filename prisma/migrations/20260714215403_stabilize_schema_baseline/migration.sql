-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('normal_user', 'trusted_user', 'lifeguard', 'concessionaire', 'municipality', 'moderator', 'admin');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('active', 'suspended', 'pending_verification');

-- CreateEnum
CREATE TYPE "VerifiedType" AS ENUM ('lifeguard', 'concessionaire', 'municipality', 'other');

-- CreateEnum
CREATE TYPE "ReputationEventType" AS ENUM ('report_confirmed', 'report_helped_change', 'report_disagreed_with_consensus', 'report_rejected', 'photo_validated', 'photo_rejected', 'moderator_adjustment', 'abuse_penalty', 'trusted_promotion');

-- CreateEnum
CREATE TYPE "ModerationQueueItemType" AS ENUM ('suspicious_report', 'conflicting_reports', 'photo_review', 'abuse_pattern', 'stale_beach', 'low_confidence_state');

-- CreateEnum
CREATE TYPE "ModerationQueueStatus" AS ENUM ('open', 'in_review', 'resolved', 'dismissed');

-- CreateEnum
CREATE TYPE "ModerationPriority" AS ENUM ('low', 'medium', 'high', 'urgent');

-- CreateEnum
CREATE TYPE "CameraMode" AS ENUM ('fixed', 'cyclic', 'rotating', 'unknown');

-- CreateEnum
CREATE TYPE "CameraSnapshotSourceType" AS ENUM ('url_fetch', 'manual_upload');

-- CreateEnum
CREATE TYPE "CameraSnapshotUsabilityStatus" AS ENUM ('pending', 'usable', 'unusable');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ModerationAction" ADD VALUE 'camera_created';
ALTER TYPE "ModerationAction" ADD VALUE 'camera_updated';
ALTER TYPE "ModerationAction" ADD VALUE 'camera_activated';
ALTER TYPE "ModerationAction" ADD VALUE 'camera_deactivated';
ALTER TYPE "ModerationAction" ADD VALUE 'camera_snapshot_captured';
ALTER TYPE "ModerationAction" ADD VALUE 'camera_snapshot_uploaded';
ALTER TYPE "ModerationAction" ADD VALUE 'camera_snapshot_updated';
ALTER TYPE "ModerationAction" ADD VALUE 'user_role_changed';
ALTER TYPE "ModerationAction" ADD VALUE 'user_status_changed';
ALTER TYPE "ModerationAction" ADD VALUE 'user_promoted_trusted';
ALTER TYPE "ModerationAction" ADD VALUE 'user_verified_type_changed';
ALTER TYPE "ModerationAction" ADD VALUE 'reputation_adjusted';

-- AlterTable
ALTER TABLE "Camera" ADD COLUMN     "lastSnapshotAt" TIMESTAMP(3),
ADD COLUMN     "mode" "CameraMode" NOT NULL DEFAULT 'unknown',
ADD COLUMN     "notes" TEXT,
ADD COLUMN     "roiMetadata" JSONB,
ADD COLUMN     "snapshotUrl" TEXT;

-- AlterTable
ALTER TABLE "FlagReport" ADD COLUMN     "userId" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "emailVerified" TIMESTAMP(3),
ADD COLUMN     "lastLoginAt" TIMESTAMP(3),
ADD COLUMN     "passwordHash" TEXT,
ADD COLUMN     "reputationScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "role" "UserRole" NOT NULL DEFAULT 'normal_user',
ADD COLUMN     "status" "UserStatus" NOT NULL DEFAULT 'active',
ADD COLUMN     "verifiedType" "VerifiedType";

-- CreateTable
CREATE TABLE "AuthSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AuthSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReputationEvent" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "flagReportId" TEXT,
    "beachId" TEXT,
    "type" "ReputationEventType" NOT NULL,
    "points" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "createdByUserId" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReputationEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModerationQueueItem" (
    "id" TEXT NOT NULL,
    "type" "ModerationQueueItemType" NOT NULL,
    "beachId" TEXT,
    "userId" TEXT,
    "flagReportId" TEXT,
    "photoEvidenceId" TEXT,
    "status" "ModerationQueueStatus" NOT NULL DEFAULT 'open',
    "priority" "ModerationPriority" NOT NULL DEFAULT 'medium',
    "reason" TEXT NOT NULL,
    "assignedToUserId" TEXT,
    "resolvedByUserId" TEXT,
    "resolutionNote" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "resolvedAt" TIMESTAMP(3),

    CONSTRAINT "ModerationQueueItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CameraSnapshot" (
    "id" TEXT NOT NULL,
    "cameraId" TEXT NOT NULL,
    "beachId" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "sourceType" "CameraSnapshotSourceType" NOT NULL,
    "capturedAt" TIMESTAMP(3) NOT NULL,
    "fetchedAtServer" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "originalSnapshotUrl" TEXT,
    "fileSizeBytes" INTEGER,
    "mimeType" TEXT,
    "imageHash" TEXT NOT NULL,
    "duplicateDetected" BOOLEAN NOT NULL DEFAULT false,
    "isUsable" BOOLEAN,
    "usabilityStatus" "CameraSnapshotUsabilityStatus" NOT NULL DEFAULT 'pending',
    "observedFlagColor" "FlagColor",
    "roiMetadata" JSONB,
    "notes" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CameraSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AuthSession_tokenHash_key" ON "AuthSession"("tokenHash");

-- CreateIndex
CREATE INDEX "AuthSession_userId_idx" ON "AuthSession"("userId");

-- CreateIndex
CREATE INDEX "AuthSession_expiresAt_idx" ON "AuthSession"("expiresAt");

-- CreateIndex
CREATE INDEX "ReputationEvent_userId_createdAt_idx" ON "ReputationEvent"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "ReputationEvent_flagReportId_idx" ON "ReputationEvent"("flagReportId");

-- CreateIndex
CREATE INDEX "ReputationEvent_beachId_idx" ON "ReputationEvent"("beachId");

-- CreateIndex
CREATE INDEX "ReputationEvent_type_idx" ON "ReputationEvent"("type");

-- CreateIndex
CREATE INDEX "ModerationQueueItem_status_priority_idx" ON "ModerationQueueItem"("status", "priority");

-- CreateIndex
CREATE INDEX "ModerationQueueItem_type_status_idx" ON "ModerationQueueItem"("type", "status");

-- CreateIndex
CREATE INDEX "ModerationQueueItem_beachId_idx" ON "ModerationQueueItem"("beachId");

-- CreateIndex
CREATE INDEX "ModerationQueueItem_userId_idx" ON "ModerationQueueItem"("userId");

-- CreateIndex
CREATE INDEX "ModerationQueueItem_flagReportId_idx" ON "ModerationQueueItem"("flagReportId");

-- CreateIndex
CREATE INDEX "ModerationQueueItem_photoEvidenceId_idx" ON "ModerationQueueItem"("photoEvidenceId");

-- CreateIndex
CREATE INDEX "CameraSnapshot_cameraId_capturedAt_idx" ON "CameraSnapshot"("cameraId", "capturedAt");

-- CreateIndex
CREATE INDEX "CameraSnapshot_beachId_capturedAt_idx" ON "CameraSnapshot"("beachId", "capturedAt");

-- CreateIndex
CREATE INDEX "CameraSnapshot_imageHash_idx" ON "CameraSnapshot"("imageHash");

-- CreateIndex
CREATE INDEX "CameraSnapshot_usabilityStatus_idx" ON "CameraSnapshot"("usabilityStatus");

-- CreateIndex
CREATE INDEX "Camera_isActive_idx" ON "Camera"("isActive");

-- CreateIndex
CREATE INDEX "FlagReport_userId_reportedAt_idx" ON "FlagReport"("userId", "reportedAt");

-- CreateIndex
CREATE INDEX "User_role_idx" ON "User"("role");

-- CreateIndex
CREATE INDEX "User_status_idx" ON "User"("status");

-- AddForeignKey
ALTER TABLE "FlagReport" ADD CONSTRAINT "FlagReport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuthSession" ADD CONSTRAINT "AuthSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReputationEvent" ADD CONSTRAINT "ReputationEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReputationEvent" ADD CONSTRAINT "ReputationEvent_flagReportId_fkey" FOREIGN KEY ("flagReportId") REFERENCES "FlagReport"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReputationEvent" ADD CONSTRAINT "ReputationEvent_beachId_fkey" FOREIGN KEY ("beachId") REFERENCES "Beach"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReputationEvent" ADD CONSTRAINT "ReputationEvent_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModerationQueueItem" ADD CONSTRAINT "ModerationQueueItem_beachId_fkey" FOREIGN KEY ("beachId") REFERENCES "Beach"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModerationQueueItem" ADD CONSTRAINT "ModerationQueueItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModerationQueueItem" ADD CONSTRAINT "ModerationQueueItem_flagReportId_fkey" FOREIGN KEY ("flagReportId") REFERENCES "FlagReport"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModerationQueueItem" ADD CONSTRAINT "ModerationQueueItem_photoEvidenceId_fkey" FOREIGN KEY ("photoEvidenceId") REFERENCES "PhotoEvidence"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModerationQueueItem" ADD CONSTRAINT "ModerationQueueItem_assignedToUserId_fkey" FOREIGN KEY ("assignedToUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModerationQueueItem" ADD CONSTRAINT "ModerationQueueItem_resolvedByUserId_fkey" FOREIGN KEY ("resolvedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CameraSnapshot" ADD CONSTRAINT "CameraSnapshot_cameraId_fkey" FOREIGN KEY ("cameraId") REFERENCES "Camera"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CameraSnapshot" ADD CONSTRAINT "CameraSnapshot_beachId_fkey" FOREIGN KEY ("beachId") REFERENCES "Beach"("id") ON DELETE CASCADE ON UPDATE CASCADE;

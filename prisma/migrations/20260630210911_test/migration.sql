-- CreateEnum
CREATE TYPE "FlagColor" AS ENUM ('green', 'yellow', 'red', 'checkered', 'blue', 'no_flag_visible', 'unknown');

-- CreateEnum
CREATE TYPE "SourceType" AS ENUM ('normal_user', 'trusted_user', 'lifeguard', 'concessionaire', 'municipality', 'admin', 'camera_ml', 'camera_manual', 'system');

-- CreateEnum
CREATE TYPE "FlagStateStatus" AS ENUM ('confirmed', 'candidate', 'conflict', 'low_confidence', 'stale', 'no_data', 'manually_overridden');

-- CreateEnum
CREATE TYPE "ConfidenceStatus" AS ENUM ('high', 'medium', 'low', 'confirming', 'conflict', 'stale', 'no_data');

-- CreateEnum
CREATE TYPE "EvidenceStatus" AS ENUM ('none', 'photo', 'photo_validated');

-- CreateEnum
CREATE TYPE "MLConfidenceLevel" AS ENUM ('low', 'medium', 'high', 'unknown');

-- CreateEnum
CREATE TYPE "ModerationAction" AS ENUM ('report_created', 'report_reviewed', 'report_approved', 'report_rejected', 'user_marked_trusted', 'source_marked_trusted', 'source_marked_untrusted', 'beach_updated', 'override_created', 'override_removed');

-- CreateTable
CREATE TABLE "Beach" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "municipality" TEXT,
    "country" TEXT NOT NULL DEFAULT 'Portugal',
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "hasLifeguard" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Beach_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT,
    "displayName" TEXT,
    "isTrusted" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Source" (
    "id" TEXT NOT NULL,
    "type" "SourceType" NOT NULL,
    "userId" TEXT,
    "name" TEXT,
    "externalId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Source_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FlagReport" (
    "id" TEXT NOT NULL,
    "beachId" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "flagColor" "FlagColor" NOT NULL,
    "reportedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "distanceMeters" DOUBLE PRECISION,
    "evidencePhotoUrl" TEXT,
    "evidenceStatus" "EvidenceStatus" NOT NULL DEFAULT 'none',
    "reportConfidence" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "metadata" JSONB,
    "moderatedAt" TIMESTAMP(3),

    CONSTRAINT "FlagReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FlagState" (
    "id" TEXT NOT NULL,
    "beachId" TEXT NOT NULL,
    "flagColor" "FlagColor" NOT NULL DEFAULT 'unknown',
    "status" "FlagStateStatus" NOT NULL DEFAULT 'no_data',
    "confidenceStatus" "ConfidenceStatus" NOT NULL DEFAULT 'no_data',
    "score" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "currentReportCount" INTEGER NOT NULL DEFAULT 0,
    "calculatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastChangedAt" TIMESTAMP(3),
    "lastConfirmedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "explanation" JSONB,
    "adminOverrideId" TEXT,

    CONSTRAINT "FlagState_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Camera" (
    "id" TEXT NOT NULL,
    "beachId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "provider" TEXT,
    "streamUrl" TEXT,
    "stillImageUrl" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Camera_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MLObservation" (
    "id" TEXT NOT NULL,
    "cameraId" TEXT NOT NULL,
    "sourceId" TEXT,
    "flagReportId" TEXT,
    "flagColor" "FlagColor" NOT NULL,
    "confidence" DOUBLE PRECISION NOT NULL,
    "confidenceLevel" "MLConfidenceLevel" NOT NULL DEFAULT 'unknown',
    "observedAt" TIMESTAMP(3) NOT NULL,
    "imageUrl" TEXT,
    "rawPayload" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MLObservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdminOverride" (
    "id" TEXT NOT NULL,
    "beachId" TEXT NOT NULL,
    "adminUserId" TEXT NOT NULL,
    "flagColor" "FlagColor" NOT NULL,
    "reason" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endsAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdminOverride_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModerationEvent" (
    "id" TEXT NOT NULL,
    "beachId" TEXT,
    "reportId" TEXT,
    "actorUserId" TEXT,
    "action" "ModerationAction" NOT NULL,
    "notes" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ModerationEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Beach_slug_key" ON "Beach"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "Source_type_idx" ON "Source"("type");

-- CreateIndex
CREATE INDEX "Source_userId_idx" ON "Source"("userId");

-- CreateIndex
CREATE INDEX "FlagReport_beachId_reportedAt_idx" ON "FlagReport"("beachId", "reportedAt");

-- CreateIndex
CREATE INDEX "FlagReport_sourceId_reportedAt_idx" ON "FlagReport"("sourceId", "reportedAt");

-- CreateIndex
CREATE INDEX "FlagReport_flagColor_idx" ON "FlagReport"("flagColor");

-- CreateIndex
CREATE UNIQUE INDEX "FlagState_beachId_key" ON "FlagState"("beachId");

-- CreateIndex
CREATE UNIQUE INDEX "FlagState_adminOverrideId_key" ON "FlagState"("adminOverrideId");

-- CreateIndex
CREATE INDEX "Camera_beachId_idx" ON "Camera"("beachId");

-- CreateIndex
CREATE UNIQUE INDEX "MLObservation_flagReportId_key" ON "MLObservation"("flagReportId");

-- CreateIndex
CREATE INDEX "MLObservation_cameraId_observedAt_idx" ON "MLObservation"("cameraId", "observedAt");

-- CreateIndex
CREATE INDEX "MLObservation_flagColor_idx" ON "MLObservation"("flagColor");

-- CreateIndex
CREATE INDEX "AdminOverride_beachId_isActive_idx" ON "AdminOverride"("beachId", "isActive");

-- CreateIndex
CREATE INDEX "AdminOverride_adminUserId_idx" ON "AdminOverride"("adminUserId");

-- CreateIndex
CREATE INDEX "ModerationEvent_beachId_createdAt_idx" ON "ModerationEvent"("beachId", "createdAt");

-- CreateIndex
CREATE INDEX "ModerationEvent_reportId_idx" ON "ModerationEvent"("reportId");

-- CreateIndex
CREATE INDEX "ModerationEvent_actorUserId_idx" ON "ModerationEvent"("actorUserId");

-- AddForeignKey
ALTER TABLE "Source" ADD CONSTRAINT "Source_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FlagReport" ADD CONSTRAINT "FlagReport_beachId_fkey" FOREIGN KEY ("beachId") REFERENCES "Beach"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FlagReport" ADD CONSTRAINT "FlagReport_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "Source"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FlagState" ADD CONSTRAINT "FlagState_beachId_fkey" FOREIGN KEY ("beachId") REFERENCES "Beach"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FlagState" ADD CONSTRAINT "FlagState_adminOverrideId_fkey" FOREIGN KEY ("adminOverrideId") REFERENCES "AdminOverride"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Camera" ADD CONSTRAINT "Camera_beachId_fkey" FOREIGN KEY ("beachId") REFERENCES "Beach"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MLObservation" ADD CONSTRAINT "MLObservation_cameraId_fkey" FOREIGN KEY ("cameraId") REFERENCES "Camera"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MLObservation" ADD CONSTRAINT "MLObservation_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "Source"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MLObservation" ADD CONSTRAINT "MLObservation_flagReportId_fkey" FOREIGN KEY ("flagReportId") REFERENCES "FlagReport"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdminOverride" ADD CONSTRAINT "AdminOverride_beachId_fkey" FOREIGN KEY ("beachId") REFERENCES "Beach"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdminOverride" ADD CONSTRAINT "AdminOverride_adminUserId_fkey" FOREIGN KEY ("adminUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModerationEvent" ADD CONSTRAINT "ModerationEvent_beachId_fkey" FOREIGN KEY ("beachId") REFERENCES "Beach"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModerationEvent" ADD CONSTRAINT "ModerationEvent_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "FlagReport"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModerationEvent" ADD CONSTRAINT "ModerationEvent_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateEnum
CREATE TYPE "PhotoEvidenceValidationStatus" AS ENUM ('pending', 'auto_validated', 'admin_validated', 'rejected');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ModerationAction" ADD VALUE 'photo_evidence_validated';
ALTER TYPE "ModerationAction" ADD VALUE 'photo_evidence_rejected';

-- CreateTable
CREATE TABLE "PhotoEvidence" (
    "id" TEXT NOT NULL,
    "flagReportId" TEXT NOT NULL,
    "beachId" TEXT NOT NULL,
    "fileUrl" TEXT NOT NULL,
    "originalFileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "fileSizeBytes" INTEGER NOT NULL,
    "submittedAtServer" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "capturedAtClient" TIMESTAMP(3),
    "fileLastModifiedAt" TIMESTAMP(3),
    "exifDateTimeOriginal" TIMESTAMP(3),
    "userLatitude" DOUBLE PRECISION,
    "userLongitude" DOUBLE PRECISION,
    "locationAccuracyMeters" DOUBLE PRECISION,
    "distanceToBeachMeters" DOUBLE PRECISION,
    "imageHash" TEXT NOT NULL,
    "duplicateDetected" BOOLEAN NOT NULL DEFAULT false,
    "evidenceTrustScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "validationStatus" "PhotoEvidenceValidationStatus" NOT NULL DEFAULT 'pending',
    "rejectionReason" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PhotoEvidence_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PhotoEvidence_flagReportId_key" ON "PhotoEvidence"("flagReportId");

-- CreateIndex
CREATE INDEX "PhotoEvidence_beachId_createdAt_idx" ON "PhotoEvidence"("beachId", "createdAt");

-- CreateIndex
CREATE INDEX "PhotoEvidence_imageHash_idx" ON "PhotoEvidence"("imageHash");

-- CreateIndex
CREATE INDEX "PhotoEvidence_validationStatus_idx" ON "PhotoEvidence"("validationStatus");

-- AddForeignKey
ALTER TABLE "PhotoEvidence" ADD CONSTRAINT "PhotoEvidence_flagReportId_fkey" FOREIGN KEY ("flagReportId") REFERENCES "FlagReport"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PhotoEvidence" ADD CONSTRAINT "PhotoEvidence_beachId_fkey" FOREIGN KEY ("beachId") REFERENCES "Beach"("id") ON DELETE CASCADE ON UPDATE CASCADE;

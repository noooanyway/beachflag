CREATE TYPE "CameraCatalogueStatus" AS ENUM ('candidate', 'reviewing', 'validated', 'discarded');
CREATE TYPE "CameraFlagVisibility" AS ENUM ('unknown', 'visible', 'not_visible');
CREATE TYPE "CameraUsagePermission" AS ENUM ('unknown', 'allowed', 'denied');
ALTER TABLE "Camera"
  ADD COLUMN "sourcePageUrl" TEXT,
  ADD COLUMN "catalogueStatus" "CameraCatalogueStatus" NOT NULL DEFAULT 'candidate',
  ADD COLUMN "flagVisibility" "CameraFlagVisibility" NOT NULL DEFAULT 'unknown',
  ADD COLUMN "usagePermission" "CameraUsagePermission" NOT NULL DEFAULT 'unknown';
CREATE INDEX "Camera_catalogueStatus_idx" ON "Camera"("catalogueStatus");

ALTER TABLE "Camera"
  ADD COLUMN "latitude" DOUBLE PRECISION,
  ADD COLUMN "longitude" DOUBLE PRECISION,
  ADD COLUMN "locationVerified" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "locationNotes" TEXT;

ALTER TABLE "Camera" ADD CONSTRAINT "Camera_location_valid" CHECK (
  ("latitude" IS NULL AND "longitude" IS NULL AND NOT "locationVerified") OR
  ("latitude" IS NOT NULL AND "longitude" IS NOT NULL AND
   "latitude" BETWEEN -90 AND 90 AND "longitude" BETWEEN -180 AND 180)
);

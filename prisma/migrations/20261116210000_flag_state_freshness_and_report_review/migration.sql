ALTER TABLE "FlagReport" ADD COLUMN "rejectedAt" TIMESTAMP(3);

ALTER TABLE "FlagState"
ADD COLUMN "confidenceScore" DOUBLE PRECISION,
ADD COLUMN "validUntil" TIMESTAMP(3),
ADD COLUMN "observedAt" TIMESTAMP(3),
ADD COLUMN "lastObservedColor" "FlagColor",
ADD COLUMN "lastObservedAt" TIMESTAMP(3),
ADD COLUMN "lastConfirmedColor" "FlagColor";

UPDATE "FlagState"
SET "lastConfirmedColor" = "flagColor"
WHERE "status" = 'confirmed'
   OR ("status" = 'candidate' AND "lastConfirmedAt" IS NOT NULL);

ALTER TABLE "ReputationEvent" ADD COLUMN "dedupKey" TEXT;
CREATE UNIQUE INDEX "ReputationEvent_dedupKey_key" ON "ReputationEvent"("dedupKey");

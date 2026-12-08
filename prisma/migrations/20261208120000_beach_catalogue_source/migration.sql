ALTER TABLE "Beach"
ADD COLUMN "officialCode" TEXT,
ADD COLUMN "catalogueSource" TEXT,
ADD COLUMN "catalogueUpdatedAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "Beach_officialCode_key" ON "Beach"("officialCode");

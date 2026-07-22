-- CreateTable
CREATE TABLE "Item" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "externalKey" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "summary" TEXT,
    "payload" JSONB NOT NULL,
    "collectedAt" DATETIME NOT NULL,
    "updatedAt" DATETIME NOT NULL,
    "sourceUrl" TEXT,
    "rawHash" TEXT,
    "adapterId" TEXT NOT NULL,
    "scrapeMeta" JSONB
);

-- CreateTable
CREATE TABLE "CrawlJob" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "adapterId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "startedAt" DATETIME,
    "finishedAt" DATETIME,
    "counts" JSONB,
    "errorSummary" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE UNIQUE INDEX "Item_externalKey_key" ON "Item"("externalKey");

-- CreateIndex
CREATE INDEX "Item_status_idx" ON "Item"("status");

-- CreateIndex
CREATE INDEX "Item_adapterId_idx" ON "Item"("adapterId");

-- CreateIndex
CREATE INDEX "Item_collectedAt_idx" ON "Item"("collectedAt");

-- CreateIndex
CREATE INDEX "CrawlJob_status_idx" ON "CrawlJob"("status");

-- CreateIndex
CREATE INDEX "CrawlJob_createdAt_idx" ON "CrawlJob"("createdAt");

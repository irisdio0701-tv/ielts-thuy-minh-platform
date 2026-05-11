-- Safe migration for automated QA and batch approval workflow.
-- This migration creates the content persistence tables when a local/staging
-- database predates the ContentItem workflow, then creates the Auto-QA indexes.
-- It does not drop, rewrite, or delete existing production data.

CREATE TABLE IF NOT EXISTS "ContentItem" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "contentType" TEXT NOT NULL,
  "skill" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "topic" TEXT,
  "difficulty" TEXT,
  "questionType" TEXT,
  "publicationStatus" TEXT NOT NULL DEFAULT 'draft_for_human_review',
  "reviewStatus" TEXT NOT NULL DEFAULT 'draft_for_human_review',
  "sourceType" TEXT NOT NULL DEFAULT 'synthetic',
  "sourceStatus" TEXT,
  "sourceAssetId" TEXT,
  "generationMethod" TEXT NOT NULL DEFAULT 'imported_or_generated',
  "teacherReviewRequired" BOOLEAN NOT NULL DEFAULT true,
  "humanReviewRequired" BOOLEAN NOT NULL DEFAULT true,
  "autoQaStatus" TEXT,
  "autoQaScore" INTEGER,
  "riskScore" INTEGER,
  "riskLevel" TEXT,
  "autoPublishEligible" BOOLEAN NOT NULL DEFAULT false,
  "publishBlocked" BOOLEAN NOT NULL DEFAULT true,
  "publishBlockReason" TEXT,
  "evidenceJson" TEXT,
  "similarityScore" REAL,
  "copyrightRiskScore" REAL,
  "fakeContentFlag" BOOLEAN NOT NULL DEFAULT false,
  "approvedByAutoQaAt" DATETIME,
  "batchApprovedBy" TEXT,
  "batchApprovedAt" DATETIME,
  "payloadJson" TEXT NOT NULL,
  "validationJson" TEXT,
  "version" INTEGER NOT NULL DEFAULT 1,
  "publishedAt" DATETIME,
  "publishedBy" TEXT,
  "archivedAt" DATETIME,
  "archivedBy" TEXT,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "ContentVersion" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "contentId" TEXT NOT NULL,
  "version" INTEGER NOT NULL,
  "payloadJson" TEXT NOT NULL,
  "createdBy" TEXT,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ContentVersion_contentId_fkey" FOREIGN KEY ("contentId") REFERENCES "ContentItem" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "ContentReviewLog" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "contentId" TEXT NOT NULL,
  "reviewerId" TEXT,
  "action" TEXT NOT NULL,
  "note" TEXT,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ContentReviewLog_contentId_fkey" FOREIGN KEY ("contentId") REFERENCES "ContentItem" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "ContentAuditLog" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "contentId" TEXT,
  "actorId" TEXT,
  "actionType" TEXT NOT NULL,
  "oldStatus" TEXT,
  "newStatus" TEXT,
  "note" TEXT,
  "payloadJson" TEXT,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ContentAuditLog_contentId_fkey" FOREIGN KEY ("contentId") REFERENCES "ContentItem" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "ContentAuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "ContentItem_skill_publicationStatus_difficulty_idx" ON "ContentItem"("skill", "publicationStatus", "difficulty");
CREATE INDEX IF NOT EXISTS "ContentItem_skill_publicationStatus_topic_idx" ON "ContentItem"("skill", "publicationStatus", "topic");
CREATE INDEX IF NOT EXISTS "ContentItem_reviewStatus_idx" ON "ContentItem"("reviewStatus");
CREATE INDEX IF NOT EXISTS "ContentItem_autoQaStatus_idx" ON "ContentItem"("autoQaStatus");
CREATE INDEX IF NOT EXISTS "ContentItem_riskLevel_idx" ON "ContentItem"("riskLevel");
CREATE INDEX IF NOT EXISTS "ContentItem_autoPublishEligible_publishBlocked_idx" ON "ContentItem"("autoPublishEligible", "publishBlocked");
CREATE INDEX IF NOT EXISTS "ContentItem_batchApprovedAt_idx" ON "ContentItem"("batchApprovedAt");

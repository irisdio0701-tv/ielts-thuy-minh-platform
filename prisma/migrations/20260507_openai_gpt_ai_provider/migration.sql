-- OpenAI GPT provider integration.
-- Additive migration only: creates AI logging/scoring/conversation/audio metadata tables.
-- No existing production tables or columns are dropped or modified.

CREATE TABLE IF NOT EXISTS "AIUsageLog" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT,
  "feature" TEXT NOT NULL,
  "provider" TEXT NOT NULL DEFAULT 'openai',
  "model" TEXT,
  "inputTokens" INTEGER,
  "outputTokens" INTEGER,
  "totalTokens" INTEGER,
  "estimatedCost" REAL,
  "status" TEXT NOT NULL,
  "latencyMs" INTEGER,
  "errorMessage" TEXT,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "AIUsageLog_userId_idx" ON "AIUsageLog"("userId");
CREATE INDEX IF NOT EXISTS "AIUsageLog_feature_idx" ON "AIUsageLog"("feature");
CREATE INDEX IF NOT EXISTS "AIUsageLog_provider_idx" ON "AIUsageLog"("provider");
CREATE INDEX IF NOT EXISTS "AIUsageLog_status_idx" ON "AIUsageLog"("status");
CREATE INDEX IF NOT EXISTS "AIUsageLog_createdAt_idx" ON "AIUsageLog"("createdAt");

CREATE TABLE IF NOT EXISTS "AIScoringResult" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT,
  "attemptId" TEXT,
  "questionId" TEXT,
  "skillType" TEXT NOT NULL,
  "provider" TEXT NOT NULL,
  "model" TEXT NOT NULL,
  "rawScore" REAL,
  "normalizedScore" REAL,
  "subScoresJson" TEXT NOT NULL DEFAULT '{}',
  "feedbackJson" TEXT NOT NULL DEFAULT '{}',
  "transcript" TEXT,
  "confidence" REAL,
  "status" TEXT NOT NULL DEFAULT 'completed',
  "errorMessage" TEXT,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL
);

CREATE INDEX IF NOT EXISTS "AIScoringResult_userId_idx" ON "AIScoringResult"("userId");
CREATE INDEX IF NOT EXISTS "AIScoringResult_attemptId_idx" ON "AIScoringResult"("attemptId");
CREATE INDEX IF NOT EXISTS "AIScoringResult_questionId_idx" ON "AIScoringResult"("questionId");
CREATE INDEX IF NOT EXISTS "AIScoringResult_skillType_idx" ON "AIScoringResult"("skillType");
CREATE INDEX IF NOT EXISTS "AIScoringResult_status_idx" ON "AIScoringResult"("status");
CREATE INDEX IF NOT EXISTS "AIScoringResult_createdAt_idx" ON "AIScoringResult"("createdAt");

CREATE TABLE IF NOT EXISTS "AIConversation" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT,
  "title" TEXT NOT NULL,
  "contextType" TEXT NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL
);

CREATE INDEX IF NOT EXISTS "AIConversation_userId_idx" ON "AIConversation"("userId");
CREATE INDEX IF NOT EXISTS "AIConversation_contextType_idx" ON "AIConversation"("contextType");
CREATE INDEX IF NOT EXISTS "AIConversation_createdAt_idx" ON "AIConversation"("createdAt");

CREATE TABLE IF NOT EXISTS "AIMessage" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "conversationId" TEXT NOT NULL,
  "role" TEXT NOT NULL,
  "content" TEXT NOT NULL,
  "metadataJson" TEXT NOT NULL DEFAULT '{}',
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AIMessage_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "AIConversation" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "AIMessage_conversationId_idx" ON "AIMessage"("conversationId");
CREATE INDEX IF NOT EXISTS "AIMessage_role_idx" ON "AIMessage"("role");
CREATE INDEX IF NOT EXISTS "AIMessage_createdAt_idx" ON "AIMessage"("createdAt");

CREATE TABLE IF NOT EXISTS "AudioAsset" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "questionId" TEXT,
  "provider" TEXT NOT NULL,
  "providerVoice" TEXT,
  "accent" TEXT,
  "objectKey" TEXT,
  "cdnUrl" TEXT,
  "mimeType" TEXT NOT NULL,
  "durationSeconds" INTEGER,
  "sizeBytes" INTEGER,
  "checksum" TEXT,
  "transcript" TEXT,
  "scriptJson" TEXT NOT NULL DEFAULT '{}',
  "status" TEXT NOT NULL DEFAULT 'NEEDS_REVIEW',
  "version" INTEGER NOT NULL DEFAULT 1,
  "verifiedById" TEXT,
  "verifiedAt" DATETIME,
  "rejectionReason" TEXT,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "AudioAsset_questionId_version_key" ON "AudioAsset"("questionId", "version");
CREATE INDEX IF NOT EXISTS "AudioAsset_questionId_idx" ON "AudioAsset"("questionId");
CREATE INDEX IF NOT EXISTS "AudioAsset_status_idx" ON "AudioAsset"("status");
CREATE INDEX IF NOT EXISTS "AudioAsset_createdAt_idx" ON "AudioAsset"("createdAt");

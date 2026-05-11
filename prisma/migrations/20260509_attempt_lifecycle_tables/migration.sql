-- Additive attempt lifecycle tables used by persisted Reading attempts and teacher-review scoring.
-- This migration is intentionally idempotent so it can be applied safely to older dev databases.

CREATE TABLE IF NOT EXISTS "StudentAttempt" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "studentId" TEXT NOT NULL,
  "skill" TEXT NOT NULL,
  "mode" TEXT NOT NULL,
  "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "submittedAt" DATETIME,
  "rawScore" INTEGER,
  "maxScore" INTEGER,
  "estimatedBand" REAL,
  "analyticsJson" TEXT,
  CONSTRAINT "StudentAttempt_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "StudentAttempt_studentId_skill_idx" ON "StudentAttempt"("studentId", "skill");

CREATE TABLE IF NOT EXISTS "AttemptAnswer" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "attemptId" TEXT NOT NULL,
  "questionId" TEXT NOT NULL,
  "studentAnswer" TEXT,
  "normalizedStudentAnswer" TEXT,
  "isCorrect" BOOLEAN,
  "scoreAwarded" INTEGER,
  "reasonCode" TEXT,
  "timeSpentSeconds" INTEGER,
  "reviewPayloadJson" TEXT,
  "mistakeTagsJson" TEXT,
  CONSTRAINT "AttemptAnswer_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "StudentAttempt" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "AttemptAnswer_attemptId_idx" ON "AttemptAnswer"("attemptId");
CREATE INDEX IF NOT EXISTS "AttemptAnswer_questionId_idx" ON "AttemptAnswer"("questionId");

CREATE TABLE IF NOT EXISTS "ScoringResult" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "attemptId" TEXT NOT NULL,
  "skill" TEXT NOT NULL,
  "rawScore" REAL,
  "estimatedBand" REAL,
  "confidence" TEXT NOT NULL DEFAULT 'medium',
  "engineVersion" TEXT NOT NULL,
  "reasoningSummary" TEXT,
  "flagsJson" TEXT,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ScoringResult_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "StudentAttempt" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "CriterionScore" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "scoringResultId" TEXT NOT NULL,
  "criterion" TEXT NOT NULL,
  "score" REAL NOT NULL,
  "rationale" TEXT,
  CONSTRAINT "CriterionScore_scoringResultId_fkey" FOREIGN KEY ("scoringResultId") REFERENCES "ScoringResult" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- Production platform runtime tables for IELTS mock tests, content management, review workflows, and assets.
-- Additive and idempotent: creates missing tables/indexes only; does not drop or rewrite existing data.

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProductionBackupRun" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "environment" TEXT NOT NULL,
    "backupType" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "storagePath" TEXT,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" DATETIME,
    "metadataJson" TEXT NOT NULL DEFAULT '{}'
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProdRole" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProdPermission" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "key" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProdRolePermission" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "roleKey" TEXT NOT NULL,
    "permissionKey" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProdUserRole" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "roleKey" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProdCourse" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "targetBand" REAL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "teacherId" TEXT,
    "startsAt" DATETIME,
    "endsAt" DATETIME,
    "metadataJson" TEXT NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProdCourseEnrollment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "courseId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProdQuestionBankItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "skill" TEXT NOT NULL,
    "questionType" TEXT NOT NULL,
    "module" TEXT,
    "prompt" TEXT NOT NULL,
    "blanksJson" TEXT NOT NULL DEFAULT '[]',
    "passageId" TEXT,
    "audioId" TEXT,
    "writingTaskId" TEXT,
    "speakingQuestionId" TEXT,
    "explanation" TEXT,
    "difficulty" TEXT NOT NULL,
    "targetBand" REAL,
    "reviewStatus" TEXT NOT NULL DEFAULT 'draft',
    "publishStatus" TEXT NOT NULL DEFAULT 'draft',
    "version" INTEGER NOT NULL DEFAULT 1,
    "sourceType" TEXT NOT NULL DEFAULT 'original',
    "createdBy" TEXT,
    "reviewedBy" TEXT,
    "publishedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProdQuestionOption" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "questionId" TEXT NOT NULL,
    "optionKey" TEXT NOT NULL,
    "optionText" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProdAnswerKey" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "questionId" TEXT NOT NULL,
    "correctAnswer" TEXT NOT NULL,
    "acceptedAnswersJson" TEXT NOT NULL DEFAULT '[]',
    "caseSensitive" BOOLEAN NOT NULL DEFAULT false,
    "punctuationSensitive" BOOLEAN NOT NULL DEFAULT false,
    "spellingTolerance" TEXT NOT NULL DEFAULT 'strict',
    "explanation" TEXT NOT NULL,
    "answerSource" TEXT NOT NULL DEFAULT 'generated_logic',
    "verifiedBy" TEXT,
    "verificationStatus" TEXT NOT NULL DEFAULT 'auto_generated',
    "lastVerifiedAt" DATETIME,
    "internalReviewerNote" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProdReadingPassage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "passageText" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "section" TEXT NOT NULL,
    "wordCount" INTEGER NOT NULL,
    "readabilityScore" INTEGER NOT NULL,
    "topic" TEXT,
    "subtopic" TEXT,
    "targetBand" REAL,
    "difficulty" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "reviewStatus" TEXT NOT NULL DEFAULT 'draft',
    "createdBy" TEXT,
    "reviewedBy" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "linkedQuestionsJson" TEXT NOT NULL DEFAULT '[]',
    "copyrightStatus" TEXT NOT NULL DEFAULT 'original',
    "reviewerNotes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProdReadingEvidenceMap" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "passageId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "paragraphNumber" INTEGER NOT NULL,
    "sentenceReference" TEXT NOT NULL,
    "explanation" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProdListeningAudio" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "audioUrl" TEXT,
    "audioDuration" INTEGER,
    "speakerCount" INTEGER NOT NULL DEFAULT 1,
    "accentType" TEXT NOT NULL,
    "section" TEXT NOT NULL,
    "module" TEXT NOT NULL DEFAULT 'IELTS Listening',
    "difficulty" TEXT NOT NULL,
    "targetBand" REAL,
    "sourceType" TEXT NOT NULL,
    "reviewStatus" TEXT NOT NULL DEFAULT 'draft',
    "createdBy" TEXT,
    "reviewedBy" TEXT,
    "linkedQuestionsJson" TEXT NOT NULL DEFAULT '[]',
    "copyrightStatus" TEXT NOT NULL DEFAULT 'needs_review',
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProdListeningTranscript" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "audioId" TEXT NOT NULL,
    "transcript" TEXT NOT NULL,
    "evidenceJson" TEXT NOT NULL DEFAULT '[]',
    "editedBy" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProdSpeakingQuestion" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "part" TEXT NOT NULL,
    "questionPrompt" TEXT NOT NULL,
    "preparationTime" INTEGER NOT NULL DEFAULT 0,
    "speakingTime" INTEGER NOT NULL,
    "difficulty" TEXT NOT NULL,
    "targetBand" REAL,
    "reviewStatus" TEXT NOT NULL DEFAULT 'draft',
    "sourceType" TEXT NOT NULL DEFAULT 'original',
    "createdBy" TEXT,
    "reviewedBy" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProdWritingTask" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "taskType" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "prompt" TEXT NOT NULL,
    "visualUrl" TEXT,
    "targetBand" REAL,
    "difficulty" TEXT NOT NULL,
    "timeLimit" INTEGER NOT NULL,
    "minimumWordCount" INTEGER NOT NULL,
    "recommendedWordCount" INTEGER NOT NULL,
    "reviewStatus" TEXT NOT NULL DEFAULT 'draft',
    "sourceType" TEXT NOT NULL DEFAULT 'original',
    "createdBy" TEXT,
    "reviewedBy" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProdMockTest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "testType" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "createdBy" TEXT,
    "publishedAt" DATETIME,
    "metadataJson" TEXT NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProdMockTestSection" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "mockTestId" TEXT NOT NULL,
    "skill" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "timeLimitMinutes" INTEGER NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "settingsJson" TEXT NOT NULL DEFAULT '{}'
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProdMockTestQuestion" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "mockTestId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProdTestSession" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "studentId" TEXT NOT NULL,
    "mockTestId" TEXT NOT NULL,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "submittedAt" DATETIME,
    "status" TEXT NOT NULL DEFAULT 'not_started',
    "currentSection" TEXT,
    "timeRemaining" INTEGER,
    "scoreReportId" TEXT,
    "metadataJson" TEXT NOT NULL DEFAULT '{}',
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProdStudentAnswer" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sessionId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "answerText" TEXT,
    "isCorrect" BOOLEAN,
    "scoreAwarded" REAL,
    "flagged" BOOLEAN NOT NULL DEFAULT false,
    "timeSpentSeconds" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProdSpeakingSubmission" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sessionId" TEXT,
    "studentId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "audioUrl" TEXT,
    "transcript" TEXT,
    "duration" INTEGER NOT NULL,
    "fluencyScore" REAL,
    "lexicalScore" REAL,
    "grammarScore" REAL,
    "pronunciationScore" REAL,
    "estimatedBand" REAL,
    "feedbackSummary" TEXT,
    "strengthsJson" TEXT NOT NULL DEFAULT '[]',
    "weaknessesJson" TEXT NOT NULL DEFAULT '[]',
    "improvementPlanJson" TEXT NOT NULL DEFAULT '[]',
    "scoredBy" TEXT NOT NULL DEFAULT 'ai',
    "reviewStatus" TEXT NOT NULL DEFAULT 'pending_ai',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProdWritingSubmission" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "studentId" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "responseText" TEXT NOT NULL,
    "wordCount" INTEGER NOT NULL,
    "submittedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "timeSpent" INTEGER,
    "taskScore" REAL,
    "coherenceCohesionScore" REAL,
    "lexicalResourceScore" REAL,
    "grammarScore" REAL,
    "estimatedBand" REAL,
    "feedbackSummary" TEXT,
    "detailedFeedbackJson" TEXT NOT NULL DEFAULT '[]',
    "sentenceFeedbackJson" TEXT NOT NULL DEFAULT '[]',
    "improvementPlanJson" TEXT NOT NULL DEFAULT '[]',
    "scoredBy" TEXT NOT NULL DEFAULT 'ai',
    "teacherReviewStatus" TEXT NOT NULL DEFAULT 'not_reviewed',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProdTeacherFeedback" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "teacherId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "submissionId" TEXT,
    "submissionType" TEXT NOT NULL,
    "feedbackText" TEXT NOT NULL,
    "scoreOverrideJson" TEXT NOT NULL DEFAULT '{}',
    "visibleToStudent" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProdContentReview" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "contentId" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "academicQuality" INTEGER,
    "ieltsRelevance" INTEGER,
    "difficultyAccuracy" INTEGER,
    "answerKeyCorrectness" INTEGER,
    "explanationQuality" INTEGER,
    "passageQuality" INTEGER,
    "audioQuality" INTEGER,
    "copyrightSafety" INTEGER,
    "grammarQuality" INTEGER,
    "formattingQuality" INTEGER,
    "studentUsability" INTEGER,
    "autoQualityScore" INTEGER NOT NULL DEFAULT 0,
    "finalQualityScore" INTEGER,
    "issueFlagsJson" TEXT NOT NULL DEFAULT '[]',
    "reviewerId" TEXT,
    "reviewerComments" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProdImportBatch" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "batchName" TEXT NOT NULL,
    "uploadedBy" TEXT NOT NULL,
    "uploadedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "format" TEXT NOT NULL,
    "totalRows" INTEGER NOT NULL DEFAULT 0,
    "successfulRows" INTEGER NOT NULL DEFAULT 0,
    "failedRows" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'uploaded',
    "errorReport" TEXT,
    "metadataJson" TEXT NOT NULL DEFAULT '{}'
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProdAuditLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "actorId" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "previousStatus" TEXT,
    "newStatus" TEXT,
    "reviewerComments" TEXT,
    "payloadJson" TEXT NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProdFileAsset" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "assetType" TEXT NOT NULL,
    "storagePath" TEXT NOT NULL,
    "publicUrl" TEXT,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "checksum" TEXT,
    "uploadedBy" TEXT,
    "visibility" TEXT NOT NULL DEFAULT 'private',
    "metadataJson" TEXT NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProdTag" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tag" TEXT NOT NULL,
    "category" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "ProdQuestionTag" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "questionId" TEXT NOT NULL,
    "tagId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "ProdRole_key_key" ON "ProdRole"("key");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "ProdPermission_key_key" ON "ProdPermission"("key");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdRolePermission_roleKey_idx" ON "ProdRolePermission"("roleKey");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdRolePermission_permissionKey_idx" ON "ProdRolePermission"("permissionKey");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "ProdRolePermission_roleKey_permissionKey_key" ON "ProdRolePermission"("roleKey", "permissionKey");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdUserRole_userId_idx" ON "ProdUserRole"("userId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdUserRole_roleKey_idx" ON "ProdUserRole"("roleKey");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdCourse_status_idx" ON "ProdCourse"("status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdCourse_teacherId_idx" ON "ProdCourse"("teacherId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdCourse_module_idx" ON "ProdCourse"("module");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdCourseEnrollment_studentId_idx" ON "ProdCourseEnrollment"("studentId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdCourseEnrollment_status_idx" ON "ProdCourseEnrollment"("status");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "ProdCourseEnrollment_courseId_studentId_key" ON "ProdCourseEnrollment"("courseId", "studentId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdQuestionBankItem_skill_idx" ON "ProdQuestionBankItem"("skill");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdQuestionBankItem_questionType_idx" ON "ProdQuestionBankItem"("questionType");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdQuestionBankItem_reviewStatus_idx" ON "ProdQuestionBankItem"("reviewStatus");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdQuestionBankItem_publishStatus_idx" ON "ProdQuestionBankItem"("publishStatus");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdQuestionBankItem_difficulty_idx" ON "ProdQuestionBankItem"("difficulty");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdQuestionBankItem_targetBand_idx" ON "ProdQuestionBankItem"("targetBand");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdQuestionBankItem_createdAt_idx" ON "ProdQuestionBankItem"("createdAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdQuestionBankItem_publishedAt_idx" ON "ProdQuestionBankItem"("publishedAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdQuestionOption_questionId_idx" ON "ProdQuestionOption"("questionId");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "ProdQuestionOption_questionId_optionKey_key" ON "ProdQuestionOption"("questionId", "optionKey");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdAnswerKey_questionId_idx" ON "ProdAnswerKey"("questionId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdAnswerKey_verificationStatus_idx" ON "ProdAnswerKey"("verificationStatus");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdAnswerKey_lastVerifiedAt_idx" ON "ProdAnswerKey"("lastVerifiedAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdReadingPassage_module_idx" ON "ProdReadingPassage"("module");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdReadingPassage_section_idx" ON "ProdReadingPassage"("section");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdReadingPassage_difficulty_idx" ON "ProdReadingPassage"("difficulty");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdReadingPassage_targetBand_idx" ON "ProdReadingPassage"("targetBand");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdReadingPassage_reviewStatus_idx" ON "ProdReadingPassage"("reviewStatus");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdReadingEvidenceMap_passageId_idx" ON "ProdReadingEvidenceMap"("passageId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdReadingEvidenceMap_questionId_idx" ON "ProdReadingEvidenceMap"("questionId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdListeningAudio_section_idx" ON "ProdListeningAudio"("section");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdListeningAudio_accentType_idx" ON "ProdListeningAudio"("accentType");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdListeningAudio_reviewStatus_idx" ON "ProdListeningAudio"("reviewStatus");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdListeningAudio_difficulty_idx" ON "ProdListeningAudio"("difficulty");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdListeningTranscript_audioId_idx" ON "ProdListeningTranscript"("audioId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdSpeakingQuestion_part_idx" ON "ProdSpeakingQuestion"("part");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdSpeakingQuestion_difficulty_idx" ON "ProdSpeakingQuestion"("difficulty");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdSpeakingQuestion_reviewStatus_idx" ON "ProdSpeakingQuestion"("reviewStatus");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdWritingTask_taskType_idx" ON "ProdWritingTask"("taskType");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdWritingTask_module_idx" ON "ProdWritingTask"("module");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdWritingTask_reviewStatus_idx" ON "ProdWritingTask"("reviewStatus");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdWritingTask_difficulty_idx" ON "ProdWritingTask"("difficulty");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdMockTest_testType_idx" ON "ProdMockTest"("testType");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdMockTest_status_idx" ON "ProdMockTest"("status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdMockTest_publishedAt_idx" ON "ProdMockTest"("publishedAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdMockTestSection_mockTestId_idx" ON "ProdMockTestSection"("mockTestId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdMockTestSection_skill_idx" ON "ProdMockTestSection"("skill");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdMockTestQuestion_questionId_idx" ON "ProdMockTestQuestion"("questionId");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "ProdMockTestQuestion_mockTestId_sectionId_questionId_key" ON "ProdMockTestQuestion"("mockTestId", "sectionId", "questionId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdTestSession_studentId_idx" ON "ProdTestSession"("studentId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdTestSession_mockTestId_idx" ON "ProdTestSession"("mockTestId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdTestSession_status_idx" ON "ProdTestSession"("status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdStudentAnswer_studentId_idx" ON "ProdStudentAnswer"("studentId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdStudentAnswer_questionId_idx" ON "ProdStudentAnswer"("questionId");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "ProdStudentAnswer_sessionId_questionId_key" ON "ProdStudentAnswer"("sessionId", "questionId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdSpeakingSubmission_studentId_idx" ON "ProdSpeakingSubmission"("studentId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdSpeakingSubmission_questionId_idx" ON "ProdSpeakingSubmission"("questionId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdSpeakingSubmission_reviewStatus_idx" ON "ProdSpeakingSubmission"("reviewStatus");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdWritingSubmission_studentId_idx" ON "ProdWritingSubmission"("studentId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdWritingSubmission_taskId_idx" ON "ProdWritingSubmission"("taskId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdWritingSubmission_teacherReviewStatus_idx" ON "ProdWritingSubmission"("teacherReviewStatus");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdTeacherFeedback_teacherId_idx" ON "ProdTeacherFeedback"("teacherId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdTeacherFeedback_studentId_idx" ON "ProdTeacherFeedback"("studentId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdTeacherFeedback_submissionType_idx" ON "ProdTeacherFeedback"("submissionType");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdContentReview_contentId_idx" ON "ProdContentReview"("contentId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdContentReview_contentType_idx" ON "ProdContentReview"("contentType");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdContentReview_status_idx" ON "ProdContentReview"("status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdContentReview_reviewerId_idx" ON "ProdContentReview"("reviewerId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdImportBatch_uploadedBy_idx" ON "ProdImportBatch"("uploadedBy");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdImportBatch_status_idx" ON "ProdImportBatch"("status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdImportBatch_uploadedAt_idx" ON "ProdImportBatch"("uploadedAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdAuditLog_actorId_idx" ON "ProdAuditLog"("actorId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdAuditLog_action_idx" ON "ProdAuditLog"("action");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdAuditLog_entityType_idx" ON "ProdAuditLog"("entityType");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdAuditLog_createdAt_idx" ON "ProdAuditLog"("createdAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdFileAsset_assetType_idx" ON "ProdFileAsset"("assetType");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdFileAsset_uploadedBy_idx" ON "ProdFileAsset"("uploadedBy");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdFileAsset_visibility_idx" ON "ProdFileAsset"("visibility");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "ProdTag_tag_key" ON "ProdTag"("tag");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdQuestionTag_questionId_idx" ON "ProdQuestionTag"("questionId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProdQuestionTag_tagId_idx" ON "ProdQuestionTag"("tagId");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "ProdQuestionTag_questionId_tagId_key" ON "ProdQuestionTag"("questionId", "tagId");

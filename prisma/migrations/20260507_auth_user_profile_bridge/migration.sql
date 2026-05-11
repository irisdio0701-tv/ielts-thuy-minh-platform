-- Additive auth/session bridge fields for production-safe user profiles.
-- This migration does not delete or rewrite existing user data.
ALTER TABLE "User" ADD COLUMN "authProviderId" TEXT;
ALTER TABLE "User" ADD COLUMN "image" TEXT;
ALTER TABLE "User" ADD COLUMN "status" TEXT NOT NULL DEFAULT 'active';
ALTER TABLE "User" ADD COLUMN "lastLoginAt" DATETIME;

CREATE UNIQUE INDEX "User_authProviderId_key" ON "User"("authProviderId");
CREATE INDEX "User_role_idx" ON "User"("role");
CREATE INDEX "User_authProviderId_idx" ON "User"("authProviderId");
CREATE INDEX "User_status_idx" ON "User"("status");
CREATE INDEX "User_createdAt_idx" ON "User"("createdAt");

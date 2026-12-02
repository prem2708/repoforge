-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- CreateEnum
CREATE TYPE "RunStatus" AS ENUM ('QUEUED', 'RUNNING', 'BASELINE_FAILED', 'RATE_LIMITED', 'FAILED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "StageName" AS ENUM ('INGESTION', 'CODEBASE_INTELLIGENCE', 'BASELINE_VERIFICATION', 'FEATURE_DISCOVERY', 'TASK_GENERATION', 'DIVERSITY_VALIDATION', 'PACKAGING');

-- CreateEnum
CREATE TYPE "StageStatus" AS ENUM ('PENDING', 'RUNNING', 'SUCCEEDED', 'FAILED', 'SKIPPED');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Run" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "repoUrl" TEXT NOT NULL,
    "commitSha" TEXT,
    "branch" TEXT,
    "testCommand" TEXT,
    "overrideBaseline" BOOLEAN NOT NULL DEFAULT false,
    "status" "RunStatus" NOT NULL DEFAULT 'QUEUED',
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "tokenUsage" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "Run_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StageEvent" (
    "id" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "stage" "StageName" NOT NULL,
    "status" "StageStatus" NOT NULL,
    "message" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),

    CONSTRAINT "StageEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ArchitectureMap" (
    "id" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "data" JSONB NOT NULL,

    CONSTRAINT "ArchitectureMap_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BaselineReport" (
    "id" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "passed" BOOLEAN NOT NULL,
    "testCommand" TEXT,
    "passedCount" INTEGER,
    "failedCount" INTEGER,
    "durationMs" INTEGER,
    "logExcerpt" TEXT,

    CONSTRAINT "BaselineReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Task" (
    "id" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "ordinal" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'New Feature',
    "description" TEXT NOT NULL,
    "expectedBehavior" JSONB NOT NULL,
    "acceptanceCriteria" JSONB NOT NULL,
    "repositoryContext" JSONB NOT NULL,
    "implementationHints" JSONB NOT NULL,
    "dependencies" JSONB NOT NULL,
    "validationRequirements" JSONB NOT NULL,
    "validationNotes" JSONB NOT NULL DEFAULT '[]',
    "baselineWarning" BOOLEAN NOT NULL DEFAULT false,
    "qualityScore" DOUBLE PRECISION,
    "diversityScore" DOUBLE PRECISION,
    "embedding" vector(384),
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',

    CONSTRAINT "Task_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Export" (
    "id" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "format" TEXT NOT NULL,
    "content" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Export_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyUsage" (
    "userId" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "runs" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "DailyUsage_pkey" PRIMARY KEY ("userId","day")
);

-- CreateIndex
CREATE INDEX "Run_userId_createdAt_idx" ON "Run"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "Run_repoUrl_commitSha_status_idx" ON "Run"("repoUrl", "commitSha", "status");

-- CreateIndex
CREATE INDEX "StageEvent_runId_idx" ON "StageEvent"("runId");

-- CreateIndex
CREATE UNIQUE INDEX "ArchitectureMap_runId_key" ON "ArchitectureMap"("runId");

-- CreateIndex
CREATE UNIQUE INDEX "BaselineReport_runId_key" ON "BaselineReport"("runId");

-- CreateIndex
CREATE UNIQUE INDEX "Task_runId_ordinal_key" ON "Task"("runId", "ordinal");

-- AddForeignKey
ALTER TABLE "Run" ADD CONSTRAINT "Run_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StageEvent" ADD CONSTRAINT "StageEvent_runId_fkey" FOREIGN KEY ("runId") REFERENCES "Run"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArchitectureMap" ADD CONSTRAINT "ArchitectureMap_runId_fkey" FOREIGN KEY ("runId") REFERENCES "Run"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BaselineReport" ADD CONSTRAINT "BaselineReport_runId_fkey" FOREIGN KEY ("runId") REFERENCES "Run"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_runId_fkey" FOREIGN KEY ("runId") REFERENCES "Run"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Export" ADD CONSTRAINT "Export_runId_fkey" FOREIGN KEY ("runId") REFERENCES "Run"("id") ON DELETE CASCADE ON UPDATE CASCADE;

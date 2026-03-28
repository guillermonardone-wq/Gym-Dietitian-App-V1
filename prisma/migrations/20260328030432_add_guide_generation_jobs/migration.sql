-- CreateEnum
CREATE TYPE "GuideGenerationStatus" AS ENUM ('queued', 'processing', 'completed', 'failed');

-- AlterTable
ALTER TABLE "GuideVersion" ADD COLUMN     "generation_job_id" TEXT;

-- CreateTable
CREATE TABLE "GuideGenerationJob" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "intake_record_id" TEXT NOT NULL,
    "guide_id" TEXT,
    "prompt_template_id" TEXT,
    "status" "GuideGenerationStatus" NOT NULL DEFAULT 'queued',
    "provider" TEXT NOT NULL,
    "model_version" TEXT,
    "prompt_template_version" INTEGER,
    "input_payload" JSONB NOT NULL,
    "prompt_text" TEXT,
    "prompt_hash" TEXT,
    "raw_response" JSONB,
    "parsed_content" TEXT,
    "validation_result" JSONB,
    "provider_response_id" TEXT,
    "stop_reason" TEXT,
    "error_message" TEXT,
    "attempt_count" INTEGER NOT NULL DEFAULT 1,
    "input_tokens" INTEGER,
    "output_tokens" INTEGER,
    "total_tokens" INTEGER,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),
    "duration_ms" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GuideGenerationJob_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GuideGenerationJob_user_id_idx" ON "GuideGenerationJob"("user_id");

-- CreateIndex
CREATE INDEX "GuideGenerationJob_intake_record_id_idx" ON "GuideGenerationJob"("intake_record_id");

-- CreateIndex
CREATE INDEX "GuideGenerationJob_guide_id_idx" ON "GuideGenerationJob"("guide_id");

-- CreateIndex
CREATE INDEX "GuideGenerationJob_prompt_template_id_idx" ON "GuideGenerationJob"("prompt_template_id");

-- CreateIndex
CREATE INDEX "GuideGenerationJob_status_idx" ON "GuideGenerationJob"("status");

-- CreateIndex
CREATE INDEX "GuideGenerationJob_started_at_idx" ON "GuideGenerationJob"("started_at");

-- CreateIndex
CREATE INDEX "GuideVersion_generation_job_id_idx" ON "GuideVersion"("generation_job_id");

-- Seed default guide generation system prompt template
INSERT INTO "PromptTemplate" (
    "id",
    "section_type",
    "version",
    "content",
    "active",
    "created_at",
    "updated_at"
)
SELECT
    'c59f47a1-c538-49c4-8b35-b90462d7f40b',
    'guide_generation_system',
    1,
    'You are the intelligence layer for The Gym Dietitian. Write a highly practical personalized nutrition guide for a single client. Keep the voice direct, supportive, and specific. Do not mention AI, prompts, or internal reasoning. Use the provided manifest section titles in order. Output clean Markdown with one level-2 heading for each section. Keep the full guide concise and useful, roughly 900 to 1200 words total. Every section should contain concrete actions, examples, and where relevant, food ideas, meal timing, and adherence guidance.',
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
WHERE NOT EXISTS (
    SELECT 1
    FROM "PromptTemplate"
    WHERE "section_type" = 'guide_generation_system'
      AND "version" = 1
);

-- AddForeignKey
ALTER TABLE "GuideVersion" ADD CONSTRAINT "GuideVersion_generation_job_id_fkey" FOREIGN KEY ("generation_job_id") REFERENCES "GuideGenerationJob"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuideGenerationJob" ADD CONSTRAINT "GuideGenerationJob_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuideGenerationJob" ADD CONSTRAINT "GuideGenerationJob_intake_record_id_fkey" FOREIGN KEY ("intake_record_id") REFERENCES "IntakeRecord"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuideGenerationJob" ADD CONSTRAINT "GuideGenerationJob_guide_id_fkey" FOREIGN KEY ("guide_id") REFERENCES "Guide"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuideGenerationJob" ADD CONSTRAINT "GuideGenerationJob_prompt_template_id_fkey" FOREIGN KEY ("prompt_template_id") REFERENCES "PromptTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

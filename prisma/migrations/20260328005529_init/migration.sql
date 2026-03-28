-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'CLIENT');

-- CreateEnum
CREATE TYPE "ClientLifecycleState" AS ENUM ('lead', 'booked', 'signed', 'intake_started', 'intake_complete', 'guide_draft', 'guide_locked', 'activated', 'active', 'disengaged', 'completed');

-- CreateEnum
CREATE TYPE "ClassificationType" AS ENUM ('STANDARD_BODY_RECOMP', 'ADVANCED_CARB_CYCLING', 'CLINICAL_ANTI_INFLAMMATORY');

-- CreateEnum
CREATE TYPE "GuideStatus" AS ENUM ('draft', 'locked', 'archived');

-- CreateEnum
CREATE TYPE "SubscriptionPlanType" AS ENUM ('beta_free', 'starter', 'premium', 'custom');

-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('active', 'past_due', 'canceled', 'paused', 'trialing');

-- CreateEnum
CREATE TYPE "ProgramStatus" AS ENUM ('active', 'paused', 'completed');

-- CreateEnum
CREATE TYPE "FoodLogType" AS ENUM ('plan_confirm', 'plan_partial', 'off_plan', 'missed', 'text_entry');

-- CreateEnum
CREATE TYPE "FoodCategory" AS ENUM ('protein', 'carb', 'fat', 'vegetable', 'fruit', 'condiment', 'beverage', 'supplement');

-- CreateEnum
CREATE TYPE "FoodSource" AS ENUM ('sandra_curated', 'usda', 'open_food_facts', 'client_custom');

-- CreateEnum
CREATE TYPE "EventType" AS ENUM ('meal_logged', 'guide_generated', 'guide_locked', 'program_activated', 'daily_completed', 'intake_submitted');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "encrypted_email" TEXT,
    "password_hash" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "encrypted_name" TEXT,
    "role" "UserRole" NOT NULL,
    "client_lifecycle_state" "ClientLifecycleState",
    "mfa_secret" TEXT,
    "mfa_enabled" BOOLEAN NOT NULL DEFAULT false,
    "email_verified" BOOLEAN NOT NULL DEFAULT false,
    "phone" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ip_address" TEXT,
    "user_agent" TEXT,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IntakeRecord" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "data" JSONB NOT NULL,
    "classification" "ClassificationType",
    "macros" JSONB,
    "submitted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IntakeRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Guide" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "intake_record_id" TEXT NOT NULL,
    "classification" "ClassificationType" NOT NULL,
    "status" "GuideStatus" NOT NULL,
    "content" TEXT NOT NULL,
    "macros" JSONB NOT NULL,
    "manifest" JSONB NOT NULL,
    "model_version" TEXT,
    "generation_duration_ms" INTEGER,
    "total_tokens" INTEGER,
    "locked_at" TIMESTAMP(3),
    "locked_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Guide_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GuideVersion" (
    "id" TEXT NOT NULL,
    "guide_id" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "macros" JSONB NOT NULL,
    "status" "GuideStatus" NOT NULL,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GuideVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GuideQualityScore" (
    "id" TEXT NOT NULL,
    "guide_id" TEXT NOT NULL,
    "guide_version_id" TEXT,
    "scored_by" TEXT NOT NULL,
    "macro_accuracy" INTEGER NOT NULL,
    "clinical_correctness" INTEGER NOT NULL,
    "voice_match" INTEGER NOT NULL,
    "completeness" INTEGER NOT NULL,
    "actionability" INTEGER NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GuideQualityScore_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PromptTemplate" (
    "id" TEXT NOT NULL,
    "section_type" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PromptTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Subscription" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "stripe_customer_id" TEXT,
    "stripe_subscription_id" TEXT,
    "plan_type" "SubscriptionPlanType" NOT NULL,
    "status" "SubscriptionStatus" NOT NULL,
    "started_at" TIMESTAMP(3) NOT NULL,
    "current_period_end" TIMESTAMP(3),
    "canceled_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Subscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProgramActivation" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "guide_id" TEXT NOT NULL,
    "start_date" DATE NOT NULL,
    "timezone" TEXT NOT NULL,
    "wake_time" TEXT NOT NULL,
    "sleep_time" TEXT NOT NULL,
    "training_time" TEXT,
    "status" "ProgramStatus" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProgramActivation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MealSchedule" (
    "id" TEXT NOT NULL,
    "activation_id" TEXT NOT NULL,
    "meal_number" INTEGER NOT NULL,
    "meal_name" TEXT NOT NULL,
    "scheduled_time" TEXT NOT NULL,
    "day_type" TEXT NOT NULL DEFAULT 'standard',
    "target_protein_g" DECIMAL(8,2) NOT NULL,
    "target_carbs_g" DECIMAL(8,2) NOT NULL,
    "target_fat_g" DECIMAL(8,2) NOT NULL,
    "target_calories" DECIMAL(10,2) NOT NULL,
    "meal_description" TEXT NOT NULL,
    "guide_section_ref" TEXT,

    CONSTRAINT "MealSchedule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FoodLog" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "activation_id" TEXT NOT NULL,
    "meal_schedule_id" TEXT,
    "log_type" "FoodLogType" NOT NULL,
    "logged_at" TIMESTAMP(3) NOT NULL,
    "scheduled_for" TIMESTAMP(3),
    "actual_protein_g" DECIMAL(8,2),
    "actual_carbs_g" DECIMAL(8,2),
    "actual_fat_g" DECIMAL(8,2),
    "actual_calories" DECIMAL(10,2),
    "notes" TEXT,
    "photo_url" TEXT,
    "adherence_score" DECIMAL(3,2),

    CONSTRAINT "FoodLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FoodItem" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "serving_size" DECIMAL(8,2) NOT NULL,
    "serving_unit" TEXT NOT NULL,
    "is_cooked_weight" BOOLEAN NOT NULL DEFAULT false,
    "calories" DECIMAL(10,2) NOT NULL,
    "protein_g" DECIMAL(8,2) NOT NULL,
    "carbs_g" DECIMAL(8,2) NOT NULL,
    "fat_g" DECIMAL(8,2) NOT NULL,
    "fiber_g" DECIMAL(8,2),
    "category" "FoodCategory" NOT NULL,
    "is_approved_clinical" BOOLEAN NOT NULL DEFAULT false,
    "source" "FoodSource" NOT NULL,
    "usda_fdc_id" INTEGER,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FoodItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailySummary" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "target_calories" DECIMAL(10,2) NOT NULL,
    "actual_calories" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "target_protein_g" DECIMAL(8,2) NOT NULL,
    "actual_protein_g" DECIMAL(8,2) NOT NULL DEFAULT 0,
    "target_carbs_g" DECIMAL(8,2) NOT NULL,
    "actual_carbs_g" DECIMAL(8,2) NOT NULL DEFAULT 0,
    "target_fat_g" DECIMAL(8,2) NOT NULL,
    "actual_fat_g" DECIMAL(8,2) NOT NULL DEFAULT 0,
    "meals_planned" INTEGER NOT NULL,
    "meals_logged" INTEGER NOT NULL DEFAULT 0,
    "meals_on_plan" INTEGER NOT NULL DEFAULT 0,
    "meals_missed" INTEGER NOT NULL DEFAULT 0,
    "adherence_score" DECIMAL(3,2) NOT NULL DEFAULT 0,
    "water_oz" DECIMAL(8,2),
    "day_type" TEXT NOT NULL DEFAULT 'standard',
    "notes" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DailySummary_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EventLog" (
    "id" TEXT NOT NULL,
    "event_id" TEXT NOT NULL,
    "event_type" "EventType" NOT NULL,
    "subscriber_name" TEXT NOT NULL,
    "processed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "success" BOOLEAN NOT NULL,
    "error_message" TEXT,
    "retry_count" INTEGER NOT NULL DEFAULT 0,
    "dead_letter" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "EventLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SubscriberError" (
    "id" TEXT NOT NULL,
    "event_id" TEXT NOT NULL,
    "event_type" "EventType" NOT NULL,
    "subscriber_name" TEXT NOT NULL,
    "error_message" TEXT NOT NULL,
    "stack_trace" TEXT,
    "retry_count" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SubscriberError_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClassificationOverride" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "original_classification" "ClassificationType" NOT NULL,
    "override_classification" "ClassificationType" NOT NULL,
    "reason" TEXT NOT NULL,
    "overridden_by" TEXT NOT NULL,
    "overridden_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClassificationOverride_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "resource_type" TEXT NOT NULL,
    "resource_id" TEXT,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_email_idx" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_role_idx" ON "User"("role");

-- CreateIndex
CREATE INDEX "User_client_lifecycle_state_idx" ON "User"("client_lifecycle_state");

-- CreateIndex
CREATE INDEX "Session_user_id_idx" ON "Session"("user_id");

-- CreateIndex
CREATE INDEX "Session_expires_at_idx" ON "Session"("expires_at");

-- CreateIndex
CREATE INDEX "IntakeRecord_user_id_idx" ON "IntakeRecord"("user_id");

-- CreateIndex
CREATE INDEX "IntakeRecord_classification_idx" ON "IntakeRecord"("classification");

-- CreateIndex
CREATE UNIQUE INDEX "IntakeRecord_user_id_version_key" ON "IntakeRecord"("user_id", "version");

-- CreateIndex
CREATE INDEX "Guide_user_id_idx" ON "Guide"("user_id");

-- CreateIndex
CREATE INDEX "Guide_intake_record_id_idx" ON "Guide"("intake_record_id");

-- CreateIndex
CREATE INDEX "Guide_status_idx" ON "Guide"("status");

-- CreateIndex
CREATE INDEX "Guide_classification_idx" ON "Guide"("classification");

-- CreateIndex
CREATE INDEX "GuideVersion_guide_id_idx" ON "GuideVersion"("guide_id");

-- CreateIndex
CREATE UNIQUE INDEX "GuideVersion_guide_id_version_key" ON "GuideVersion"("guide_id", "version");

-- CreateIndex
CREATE INDEX "GuideQualityScore_guide_id_idx" ON "GuideQualityScore"("guide_id");

-- CreateIndex
CREATE INDEX "GuideQualityScore_scored_by_idx" ON "GuideQualityScore"("scored_by");

-- CreateIndex
CREATE INDEX "PromptTemplate_section_type_idx" ON "PromptTemplate"("section_type");

-- CreateIndex
CREATE INDEX "PromptTemplate_active_idx" ON "PromptTemplate"("active");

-- CreateIndex
CREATE UNIQUE INDEX "PromptTemplate_section_type_version_key" ON "PromptTemplate"("section_type", "version");

-- CreateIndex
CREATE UNIQUE INDEX "Subscription_user_id_key" ON "Subscription"("user_id");

-- CreateIndex
CREATE INDEX "Subscription_user_id_idx" ON "Subscription"("user_id");

-- CreateIndex
CREATE INDEX "Subscription_status_idx" ON "Subscription"("status");

-- CreateIndex
CREATE INDEX "Subscription_stripe_customer_id_idx" ON "Subscription"("stripe_customer_id");

-- CreateIndex
CREATE INDEX "ProgramActivation_user_id_idx" ON "ProgramActivation"("user_id");

-- CreateIndex
CREATE INDEX "ProgramActivation_guide_id_idx" ON "ProgramActivation"("guide_id");

-- CreateIndex
CREATE INDEX "ProgramActivation_status_idx" ON "ProgramActivation"("status");

-- CreateIndex
CREATE INDEX "MealSchedule_activation_id_idx" ON "MealSchedule"("activation_id");

-- CreateIndex
CREATE INDEX "FoodLog_user_id_idx" ON "FoodLog"("user_id");

-- CreateIndex
CREATE INDEX "FoodLog_activation_id_idx" ON "FoodLog"("activation_id");

-- CreateIndex
CREATE INDEX "FoodLog_meal_schedule_id_idx" ON "FoodLog"("meal_schedule_id");

-- CreateIndex
CREATE INDEX "FoodLog_logged_at_idx" ON "FoodLog"("logged_at");

-- CreateIndex
CREATE INDEX "FoodLog_log_type_idx" ON "FoodLog"("log_type");

-- CreateIndex
CREATE INDEX "FoodItem_name_idx" ON "FoodItem"("name");

-- CreateIndex
CREATE INDEX "FoodItem_category_idx" ON "FoodItem"("category");

-- CreateIndex
CREATE INDEX "FoodItem_source_idx" ON "FoodItem"("source");

-- CreateIndex
CREATE INDEX "FoodItem_usda_fdc_id_idx" ON "FoodItem"("usda_fdc_id");

-- CreateIndex
CREATE INDEX "FoodItem_is_approved_clinical_idx" ON "FoodItem"("is_approved_clinical");

-- CreateIndex
CREATE INDEX "DailySummary_user_id_idx" ON "DailySummary"("user_id");

-- CreateIndex
CREATE INDEX "DailySummary_date_idx" ON "DailySummary"("date");

-- CreateIndex
CREATE UNIQUE INDEX "DailySummary_user_id_date_key" ON "DailySummary"("user_id", "date");

-- CreateIndex
CREATE INDEX "EventLog_event_id_idx" ON "EventLog"("event_id");

-- CreateIndex
CREATE INDEX "EventLog_event_type_idx" ON "EventLog"("event_type");

-- CreateIndex
CREATE INDEX "EventLog_subscriber_name_idx" ON "EventLog"("subscriber_name");

-- CreateIndex
CREATE UNIQUE INDEX "EventLog_event_id_subscriber_name_key" ON "EventLog"("event_id", "subscriber_name");

-- CreateIndex
CREATE INDEX "SubscriberError_event_id_idx" ON "SubscriberError"("event_id");

-- CreateIndex
CREATE INDEX "SubscriberError_subscriber_name_idx" ON "SubscriberError"("subscriber_name");

-- CreateIndex
CREATE INDEX "SubscriberError_created_at_idx" ON "SubscriberError"("created_at");

-- CreateIndex
CREATE INDEX "ClassificationOverride_user_id_idx" ON "ClassificationOverride"("user_id");

-- CreateIndex
CREATE INDEX "ClassificationOverride_overridden_by_idx" ON "ClassificationOverride"("overridden_by");

-- CreateIndex
CREATE INDEX "AuditLog_user_id_idx" ON "AuditLog"("user_id");

-- CreateIndex
CREATE INDEX "AuditLog_action_idx" ON "AuditLog"("action");

-- CreateIndex
CREATE INDEX "AuditLog_created_at_idx" ON "AuditLog"("created_at");

-- CreateIndex
CREATE INDEX "AuditLog_user_id_action_created_at_idx" ON "AuditLog"("user_id", "action", "created_at");

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IntakeRecord" ADD CONSTRAINT "IntakeRecord_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Guide" ADD CONSTRAINT "Guide_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Guide" ADD CONSTRAINT "Guide_intake_record_id_fkey" FOREIGN KEY ("intake_record_id") REFERENCES "IntakeRecord"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuideVersion" ADD CONSTRAINT "GuideVersion_guide_id_fkey" FOREIGN KEY ("guide_id") REFERENCES "Guide"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuideQualityScore" ADD CONSTRAINT "GuideQualityScore_guide_id_fkey" FOREIGN KEY ("guide_id") REFERENCES "Guide"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuideQualityScore" ADD CONSTRAINT "GuideQualityScore_scored_by_fkey" FOREIGN KEY ("scored_by") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgramActivation" ADD CONSTRAINT "ProgramActivation_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgramActivation" ADD CONSTRAINT "ProgramActivation_guide_id_fkey" FOREIGN KEY ("guide_id") REFERENCES "Guide"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MealSchedule" ADD CONSTRAINT "MealSchedule_activation_id_fkey" FOREIGN KEY ("activation_id") REFERENCES "ProgramActivation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FoodLog" ADD CONSTRAINT "FoodLog_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FoodLog" ADD CONSTRAINT "FoodLog_activation_id_fkey" FOREIGN KEY ("activation_id") REFERENCES "ProgramActivation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FoodLog" ADD CONSTRAINT "FoodLog_meal_schedule_id_fkey" FOREIGN KEY ("meal_schedule_id") REFERENCES "MealSchedule"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailySummary" ADD CONSTRAINT "DailySummary_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClassificationOverride" ADD CONSTRAINT "ClassificationOverride_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

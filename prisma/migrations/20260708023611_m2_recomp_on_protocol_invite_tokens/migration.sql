-- AlterEnum
ALTER TYPE "ClassificationType" ADD VALUE 'RECOMP_ON_PROTOCOL';

-- DropIndex
DROP INDEX "PromptTemplate_section_type_version_key";

-- AlterTable
ALTER TABLE "PromptTemplate" ADD COLUMN     "classification" "ClassificationType";

-- CreateTable
CREATE TABLE "InviteToken" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "used_at" TIMESTAMP(3),
    "created_by" TEXT NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InviteToken_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "InviteToken_token_hash_key" ON "InviteToken"("token_hash");

-- CreateIndex
CREATE INDEX "InviteToken_user_id_idx" ON "InviteToken"("user_id");

-- CreateIndex
CREATE INDEX "InviteToken_expires_at_idx" ON "InviteToken"("expires_at");

-- CreateIndex
CREATE INDEX "PromptTemplate_classification_idx" ON "PromptTemplate"("classification");

-- CreateIndex
CREATE UNIQUE INDEX "PromptTemplate_section_type_classification_version_key" ON "PromptTemplate"("section_type", "classification", "version");

-- AddForeignKey
ALTER TABLE "InviteToken" ADD CONSTRAINT "InviteToken_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


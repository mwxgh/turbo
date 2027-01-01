-- AlterTable
ALTER TABLE "studio_progress" ADD COLUMN     "review_at" TIMESTAMPTZ(3),
ADD COLUMN     "review_stage" INTEGER NOT NULL DEFAULT 0;

-- Lessons already finished are first due for review the day after they were finished
UPDATE "studio_progress" SET "review_at" = "completed_at" + INTERVAL '1 day' WHERE "completed_at" IS NOT NULL;

-- CreateIndex
CREATE INDEX "studio_progress_user_id_review_at_idx" ON "studio_progress"("user_id", "review_at");

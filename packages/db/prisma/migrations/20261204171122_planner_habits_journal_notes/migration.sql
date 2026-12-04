-- CreateEnum
CREATE TYPE "PlannerMood" AS ENUM ('GREAT', 'OKAY', 'TOUGH');

-- AlterEnum
ALTER TYPE "NotificationKind" ADD VALUE 'PLANNER_REMINDER';

-- AlterTable
ALTER TABLE "planner_tasks" ADD COLUMN     "completed_at" TIMESTAMPTZ(3);

-- Backfill: tasks already done count as done at their last change
UPDATE "planner_tasks" SET "completed_at" = "updated_at" WHERE "status" = 'DONE';

-- CreateTable
CREATE TABLE "planner_habits" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "why" VARCHAR(300),
    "color" VARCHAR(16) NOT NULL DEFAULT 'emerald',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "planner_habits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "planner_habit_checks" (
    "habit_id" UUID NOT NULL,
    "date" DATE NOT NULL,

    CONSTRAINT "planner_habit_checks_pkey" PRIMARY KEY ("habit_id","date")
);

-- CreateTable
CREATE TABLE "planner_journal_entries" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "mood" "PlannerMood",
    "title" VARCHAR(200),
    "body" VARCHAR(5000) NOT NULL,
    "prompt" VARCHAR(200),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "planner_journal_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "planner_notes" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL DEFAULT '',
    "body" VARCHAR(10000) NOT NULL DEFAULT '',
    "tag" VARCHAR(32),
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "planner_notes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "planner_habits_user_id_name_key" ON "planner_habits"("user_id", "name");

-- CreateIndex
CREATE INDEX "planner_journal_entries_user_id_date_idx" ON "planner_journal_entries"("user_id", "date");

-- CreateIndex
CREATE INDEX "planner_notes_user_id_pinned_updated_at_idx" ON "planner_notes"("user_id", "pinned", "updated_at");

-- CreateIndex
CREATE INDEX "planner_tasks_user_id_completed_at_idx" ON "planner_tasks"("user_id", "completed_at");

-- AddForeignKey
ALTER TABLE "planner_habits" ADD CONSTRAINT "planner_habits_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "planner_habit_checks" ADD CONSTRAINT "planner_habit_checks_habit_id_fkey" FOREIGN KEY ("habit_id") REFERENCES "planner_habits"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "planner_journal_entries" ADD CONSTRAINT "planner_journal_entries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "planner_notes" ADD CONSTRAINT "planner_notes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

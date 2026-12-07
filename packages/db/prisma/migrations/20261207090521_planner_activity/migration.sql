-- CreateEnum
CREATE TYPE "PlannerActivityAction" AS ENUM ('CREATED', 'UPDATED', 'DELETED');

-- CreateTable
CREATE TABLE "planner_activity" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "task_id" UUID,
    "title" VARCHAR(200) NOT NULL,
    "action" "PlannerActivityAction" NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "undone_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "planner_activity_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "planner_activity_user_id_created_at_idx" ON "planner_activity"("user_id", "created_at");

-- AddForeignKey
ALTER TABLE "planner_activity" ADD CONSTRAINT "planner_activity_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

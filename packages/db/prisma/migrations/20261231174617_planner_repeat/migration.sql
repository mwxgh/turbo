-- CreateEnum
CREATE TYPE "PlannerRepeat" AS ENUM ('DAILY', 'WEEKDAYS', 'WEEKLY', 'MONTHLY');

-- AlterTable
ALTER TABLE "planner_tasks" ADD COLUMN     "repeat" "PlannerRepeat";

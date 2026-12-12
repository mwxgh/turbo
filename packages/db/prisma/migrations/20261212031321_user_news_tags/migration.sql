-- AlterTable
ALTER TABLE "users" ADD COLUMN     "news_tags" VARCHAR(30)[] DEFAULT ARRAY[]::VARCHAR(30)[];

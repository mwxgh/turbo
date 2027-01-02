-- CreateTable
CREATE TABLE "lingo_podcasts" (
    "id" UUID NOT NULL,
    "exam" VARCHAR(32) NOT NULL,
    "slug" VARCHAR(80) NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "summary" VARCHAR(500) NOT NULL DEFAULT '',
    "difficulty" "LingoDifficulty" NOT NULL,
    "audio_key" VARCHAR(255) NOT NULL,
    "lines" JSONB NOT NULL,
    "source_url" VARCHAR(500),
    "order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "lingo_podcasts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "lingo_podcasts_exam_order_idx" ON "lingo_podcasts"("exam", "order");

-- CreateIndex
CREATE UNIQUE INDEX "lingo_podcasts_exam_slug_key" ON "lingo_podcasts"("exam", "slug");

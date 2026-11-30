-- CreateTable
CREATE TABLE "studio_track_languages" (
    "framework_id" UUID NOT NULL,
    "language_id" UUID NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "studio_track_languages_pkey" PRIMARY KEY ("framework_id","language_id")
);

-- CreateIndex
CREATE INDEX "studio_track_languages_language_id_idx" ON "studio_track_languages"("language_id");

-- AddForeignKey
ALTER TABLE "studio_track_languages" ADD CONSTRAINT "studio_track_languages_framework_id_fkey" FOREIGN KEY ("framework_id") REFERENCES "studio_tracks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "studio_track_languages" ADD CONSTRAINT "studio_track_languages_language_id_fkey" FOREIGN KEY ("language_id") REFERENCES "studio_tracks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

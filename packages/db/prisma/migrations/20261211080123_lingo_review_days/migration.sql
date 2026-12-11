-- CreateTable
CREATE TABLE "lingo_review_days" (
    "user_id" UUID NOT NULL,
    "exam" VARCHAR(32) NOT NULL,
    "day" DATE NOT NULL,

    CONSTRAINT "lingo_review_days_pkey" PRIMARY KEY ("user_id","exam","day")
);

-- AddForeignKey
ALTER TABLE "lingo_review_days" ADD CONSTRAINT "lingo_review_days_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill: the last review day of every card state is all that was kept so far
INSERT INTO "lingo_review_days" ("user_id", "exam", "day")
SELECT DISTINCT s."user_id", COALESCE(d."exam", ''), (s."last_review" AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
FROM "lingo_card_states" s
JOIN "lingo_cards" c ON c."id" = s."card_id"
JOIN "lingo_decks" d ON d."id" = c."deck_id"
WHERE s."last_review" IS NOT NULL
ON CONFLICT DO NOTHING;

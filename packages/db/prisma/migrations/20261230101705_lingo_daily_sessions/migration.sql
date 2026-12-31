-- CreateTable
CREATE TABLE "lingo_daily_sessions" (
    "user_id" UUID NOT NULL,
    "exam" VARCHAR(32) NOT NULL,
    "day" DATE NOT NULL,
    "steps" TEXT[],
    "writing" VARCHAR(500),
    "feedback" JSONB,

    CONSTRAINT "lingo_daily_sessions_pkey" PRIMARY KEY ("user_id","exam","day")
);

-- AddForeignKey
ALTER TABLE "lingo_daily_sessions" ADD CONSTRAINT "lingo_daily_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

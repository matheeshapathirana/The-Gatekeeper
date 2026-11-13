-- CreateTable
CREATE TABLE "topic_stats" (
    "user_id" INTEGER NOT NULL,
    "category" TEXT NOT NULL,
    "decided" INTEGER NOT NULL DEFAULT 0,
    "correct" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "topic_stats_pkey" PRIMARY KEY ("user_id","category")
);

-- AddForeignKey
ALTER TABLE "topic_stats" ADD CONSTRAINT "topic_stats_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

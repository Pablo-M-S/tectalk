-- CreateTable
CREATE TABLE "dictionary_marks" (
    "userId" UUID NOT NULL,
    "termId" UUID NOT NULL,
    "trackId" UUID NOT NULL,
    "memorizedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dictionary_marks_pkey" PRIMARY KEY ("userId","termId","trackId")
);

-- CreateIndex
CREATE INDEX "dictionary_marks_userId_idx" ON "dictionary_marks"("userId");

-- AddForeignKey
ALTER TABLE "dictionary_marks" ADD CONSTRAINT "dictionary_marks_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dictionary_marks" ADD CONSTRAINT "dictionary_marks_termId_fkey" FOREIGN KEY ("termId") REFERENCES "terms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dictionary_marks" ADD CONSTRAINT "dictionary_marks_trackId_fkey" FOREIGN KEY ("trackId") REFERENCES "tracks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Quem já dominou palavras no caderno começa com elas marcadas.
INSERT INTO "dictionary_marks" ("userId", "termId", "trackId", "memorizedAt")
SELECT "userId", "termId", "trackId", COALESCE("masteredAt", CURRENT_TIMESTAMP)
FROM "notebook_entries"
WHERE "status" = 'MASTERED'
ON CONFLICT DO NOTHING;

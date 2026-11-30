-- CreateTable
CREATE TABLE "stories" (
    "id" UUID NOT NULL,
    "lessonId" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 1,
    "content" JSONB NOT NULL,
    "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',

    CONSTRAINT "stories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "story_completions" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "storyId" UUID NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "xpEarned" INTEGER NOT NULL,
    "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "story_completions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "stories_lessonId_position_idx" ON "stories"("lessonId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "stories_lessonId_slug_key" ON "stories"("lessonId", "slug");

-- CreateIndex
CREATE INDEX "story_completions_userId_storyId_idx" ON "story_completions"("userId", "storyId");

-- AddForeignKey
ALTER TABLE "stories" ADD CONSTRAINT "stories_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "story_completions" ADD CONSTRAINT "story_completions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "story_completions" ADD CONSTRAINT "story_completions_storyId_fkey" FOREIGN KEY ("storyId") REFERENCES "stories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

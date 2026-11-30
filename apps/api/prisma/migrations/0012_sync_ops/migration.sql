-- CreateTable
CREATE TABLE "sync_ops" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "appliedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sync_ops_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sync_ops_userId_idx" ON "sync_ops"("userId");

-- AddForeignKey
ALTER TABLE "sync_ops" ADD CONSTRAINT "sync_ops_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

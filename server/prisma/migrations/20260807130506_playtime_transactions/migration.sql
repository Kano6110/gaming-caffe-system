-- CreateEnum
CREATE TYPE "TransactionType" AS ENUM ('CHARGE', 'CONSUMPTION', 'ADMIN_ADJUSTMENT');

-- CreateTable
CREATE TABLE "playtime_transactions" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "amountSeconds" INTEGER NOT NULL,
    "type" "TransactionType" NOT NULL,
    "sessionId" TEXT,
    "processedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "playtime_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "playtime_transactions_userId_idx" ON "playtime_transactions"("userId");

-- CreateIndex
CREATE INDEX "playtime_transactions_sessionId_idx" ON "playtime_transactions"("sessionId");

-- AddForeignKey
ALTER TABLE "playtime_transactions" ADD CONSTRAINT "playtime_transactions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "playtime_transactions" ADD CONSTRAINT "playtime_transactions_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "playtime_transactions" ADD CONSTRAINT "playtime_transactions_processedById_fkey" FOREIGN KEY ("processedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

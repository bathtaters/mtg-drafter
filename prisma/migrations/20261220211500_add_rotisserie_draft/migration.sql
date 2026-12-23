-- CreateEnum
CREATE TYPE "DraftType" AS ENUM ('cube', 'booster', 'rotisserie');

-- AlterTable
ALTER TABLE "Game" ADD COLUMN "type" "DraftType";

-- AlterTable
ALTER TABLE "Player" ADD COLUMN "autopick" BOOL NOT NULL DEFAULT false;

-- CreateTable
-- (Foreign keys and the index are declared inline: CockroachDB 26+ locks a new
--  table's schema, so separate ALTER TABLE / CREATE INDEX statements would fail.)
CREATE TABLE "QueuedCard" (
    "id" STRING NOT NULL,
    "order" INT4 NOT NULL,
    "parentId" STRING,
    "playerId" STRING NOT NULL,
    "cardId" STRING NOT NULL,

    CONSTRAINT "QueuedCard_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "QueuedCard_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "QueuedCard_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "GameCard"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "QueuedCard_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "QueuedCard"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    INDEX "QueuedCard_playerId_idx" ("playerId"),
    INDEX "QueuedCard_cardId_idx" ("cardId"),
    INDEX "QueuedCard_parentId_idx" ("parentId")
);

-- CreateEnum
CREATE TYPE "DraftType" AS ENUM ('cube', 'booster', 'rotisserie');

-- AlterTable
ALTER TABLE "Game" ADD COLUMN "type" "DraftType";

-- AlterTable
ALTER TABLE "Player" ADD COLUMN "autopick" BOOL NOT NULL DEFAULT false;
ALTER TABLE "Player" ADD COLUMN "queue" JSONB NOT NULL DEFAULT '[]';

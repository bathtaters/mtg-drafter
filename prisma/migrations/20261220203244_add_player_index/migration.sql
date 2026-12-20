-- Add seat-order column (nullable first so existing rows are allowed)
ALTER TABLE "Player" ADD COLUMN "index" INT4;

-- Backfill existing games using the order they were effectively using
-- (primary-key order within each game, i.e. the "Player_gameId_idx" scan order)
UPDATE "Player" SET "index" = ranked.idx - 1
FROM (
  SELECT "id", ROW_NUMBER() OVER (PARTITION BY "gameId" ORDER BY "id") AS idx
  FROM "Player"
) AS ranked
WHERE "Player"."id" = ranked."id";

-- Enforce
ALTER TABLE "Player" ALTER COLUMN "index" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Player_gameId_index_key" ON "Player"("gameId", "index");

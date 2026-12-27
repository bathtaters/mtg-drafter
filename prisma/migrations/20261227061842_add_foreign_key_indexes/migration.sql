-- CreateIndex
CREATE INDEX "Ban_gameId_idx" ON "Ban"("gameId");
-- CreateIndex
CREATE INDEX "Game_hostId_idx" ON "Game"("hostId");
-- CreateIndex
CREATE INDEX "GameCard_gameId_packIdx_idx" ON "GameCard"("gameId", "packIdx");
-- CreateIndex
CREATE INDEX "GameCard_playerId_idx" ON "GameCard"("playerId");
-- CreateIndex
CREATE INDEX "LogEntry_gameId_time_idx" ON "LogEntry"("gameId", "time");
-- CreateIndex
CREATE INDEX "Player_sessionId_idx" ON "Player"("sessionId");
-- CreateIndex
CREATE INDEX "Watcher_gameId_idx" ON "Watcher"("gameId");

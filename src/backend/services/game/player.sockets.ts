import type {
  GameNamespace,
  GameSocket,
} from "backend/controllers/game.socket.d";
import type { BasicLands, Player } from "types/game";
import { getExisitingSessionId } from "backend/libs/auth";
import prisma from "backend/libs/db";
import {
  banPlayer,
  getPlayerGame,
  renamePlayer,
  setStatus,
  swapCard,
  updateLands,
} from "./player.services";
import { checkBanOrLock } from "./game.services";
import { assertHost } from "./auth.services";
import { getHasViewed, setWatcher } from "./log.services";
import { handleBotPicks } from "./game.sockets";
import { resetSeat } from "backend/services/roto/roto.sockets";
import { gameIsEnded } from "components/game/shared/game.utils";
import validation from "types/game.validation";
import { BOT, AUTOMATED } from "assets/constants";
import { banMsg, viewedMsg } from "assets/strings";

export default function addPlayerListeners(
  io: GameNamespace,
  socket: GameSocket,
  currentSessionId: Player["sessionId"],
) {
  socket.on("setName", async (playerId, name, byHost) => {
    try {
      // Validation
      playerId = validation.id.parse(playerId);
      name = validation.name.parse(name);
      if (!name) throw new Error("No name provided");

      // Update DB
      const player = await renamePlayer(
        playerId,
        name,
        currentSessionId,
        byHost ? currentSessionId : null,
      );
      player != null && io.emit("updateName", player.id, player.name);

      // Handle Error
    } catch (err: any) {
      socket.emit(
        "errorMsg",
        `Error changing name: ${err.message || "Unknown"}`,
      );
    }
  });

  socket.on("setStatus", async (playerId, status, byHost, callback) => {
    try {
      // Validation
      playerId = validation.id.parse(playerId);
      status = validation.status.parse(status);

      const game = await getPlayerGame(playerId);
      if (!game) throw new Error("Player not found");

      const sessionId =
        status === "bot" ? BOT : getExisitingSessionId(socket.request);
      if (sessionId == null) throw new Error("Missing user identity");

      const isBanned =
        sessionId !== BOT &&
        (await checkBanOrLock(game.id, sessionId, status === "join"));
      if (isBanned) throw new Error(banMsg);

      const isHost = !!currentSessionId && game.hostId === currentSessionId;
      if (byHost && !isHost) throw new Error("Only the host can do that");
      const ownsSeat =
        !!currentSessionId && game.seatSessionId === currentSessionId;
      if (status !== "join" && !isHost && !ownsSeat)
        throw new Error("This is not your seat");
      if (status === "join" && !isHost && !ownsSeat && game.seatSessionId)
        throw new Error("Seat is taken");

      // Prevent players who have viewed cards from joining active games
      const leave = status === "leave";
      const hasViewed =
        !leave &&
        !gameIsEnded(game) &&
        (await getHasViewed(game.id, sessionId));
      if (hasViewed) throw new Error(viewedMsg);

      // Update DB
      const player = await setStatus(
        playerId,
        sessionId,
        leave,
        byHost ? currentSessionId : null,
        game.seatSessionId,
      );
      if (!player?.id) throw new Error("Player not found");

      // A seat's next occupant starts without its queue or autopick
      if (socket.data.isRoto) {
        await resetSeat(io, game.id, playerId);
        player.queue = []; // (Don't send the old occupant's private queue)
      }

      // Force logout if Watching game
      if (!leave && sessionId !== BOT && !gameIsEnded(game)) {
        const count = await setWatcher(
          game.id,
          sessionId,
          false,
          AUTOMATED,
          true,
        );
        if (count) {
          io.emit("updateWatcher", sessionId, false, undefined);
          callback(undefined);
        }
      }

      // Update Client(s)
      io.emit("updateSlot", player?.id || playerId, player?.sessionId || null);
      callback(player);

      if (status === "bot") await handleBotPicks(io, socket, player.gameId);

      // Handle Error
    } catch (err: any) {
      socket.emit(
        "errorMsg",
        `Unable to ${status || "set status"}: ${err.message || "Unknown"}`,
      );
      callback(undefined);
    }
  });

  socket.on("swapBoards", async (gameCardId, toBoard, callback) => {
    try {
      // Validation
      gameCardId = validation.id.parse(gameCardId);
      toBoard = validation.board.parse(toBoard);

      // Update DB
      const card = await swapCard(gameCardId, toBoard);
      callback(card?.id, card?.board);

      // Handle Error
    } catch (err: any) {
      socket.emit(
        "errorMsg",
        `Error updating card position: ${err.message || "Unknown"}`,
      );
    }
  });

  socket.on("setLands", async (playerId, lands, callback) => {
    try {
      // Validation
      playerId = validation.id.parse(playerId);
      lands = validation.basics.parse(lands) as BasicLands;

      // Update DB
      const newLands = await updateLands(playerId, lands);
      callback(newLands);

      // Handle Error
    } catch (err: any) {
      socket.emit(
        "errorMsg",
        `Error setting basic lands: ${err.message || "Unknown"}`,
      );
    }
  });

  socket.on("banSession", async (gameId, sessionId, unban, playerId) => {
    try {
      // Validation
      gameId = validation.id.parse(gameId);
      sessionId = validation.session.nullable().parse(sessionId);
      unban = validation.bool.parse(unban);
      playerId = validation.id.nullable().optional().parse(playerId);
      await assertHost(io, gameId, currentSessionId);

      // Rotisserie: the seats a ban empties lose their queue and autopick
      // (as when a player leaves or is kicked)
      const seats =
        socket.data.isRoto && sessionId && !unban
          ? await prisma.player.findMany({
              where: { gameId, sessionId },
              select: { id: true },
            })
          : [];

      // Update DB
      const result = await banPlayer(
        gameId,
        currentSessionId,
        sessionId,
        unban,
        playerId,
      );
      if (result.unban !== unban) throw new Error("Update failed");
      for (const { id } of seats) await resetSeat(io, gameId, id);

      // Update Client(s)
      io.emit("updateBan", result);
    } catch (err: any) {
      socket.emit(
        "errorMsg",
        `Error updating ${sessionId ? "user ban" : "game lock"} status: ${err.message || "Unknown"}`,
      );
    }
  });
}

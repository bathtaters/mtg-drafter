import type { Game, Player } from "@prisma-gen/client";
import type {
  GameNamespace,
  GameSocket,
} from "backend/controllers/game.socket.d";
import { isDbErr } from "backend/libs/db";
import { metrics } from "backend/libs/metrics";
import serialized from "backend/libs/serialized";
import {
  nextRound,
  pauseGame,
  resumeGame,
  pickCard,
  updateGame,
  checkBan,
  undoPick,
} from "./game.services";
import { getBotPicks } from "./bot.services";
import {
  setWatcher,
  setPassword,
  testPassword,
  userInGame,
  userIsWatcher,
  canView,
} from "./log.services";
import { getTimerSettings } from "backend/services/roto/roto.services";
import { getRotoPickSeconds } from "backend/utils/roto/roto.utils";
import { continueDraft } from "backend/services/roto/roto.runtime";
import {
  handleRotoRound,
  handleRotoUndo,
} from "backend/services/roto/roto.sockets";
import { assertHost } from "./auth.services";
import { setupLimits } from "assets/constants";
import validation, { authPassword, gameOptions } from "types/game.validation";
import { pickNumber } from "types/roto.validation";
import { gameIsEnded } from "components/game/shared/game.utils";
import { banMsg, noPwMsg, viewAuthError } from "assets/strings";

export default function addGameListeners(
  io: GameNamespace,
  socket: GameSocket,
  currentSessionId: Player["sessionId"],
) {
  socket.on("setOptions", async (gameId, options) => {
    try {
      // Validation
      gameId = validation.id.parse(gameId);
      options = gameOptions.parse(options);
      if (!options) throw new Error("No title provided");

      // Rotisserie settings drive the pick engine: host only
      const { isRoto } = socket.data;
      if (isRoto) await assertHost(io, gameId, currentSessionId);
      if (isRoto && (options.timerBase ?? 0) > setupLimits.rotoTimer.max)
        throw new Error("Invalid timer setting");
      const prevTimer = isRoto
        ? ((await getTimerSettings(gameId))?.timerBase ?? null)
        : null;

      // Update DB
      const result = await updateGame(gameId, options, currentSessionId);
      result != null &&
        Object.keys(result).length &&
        io.emit("updateGame", result);

      // Rotisserie: restart the pick clock when the length actually changed
      if (
        isRoto &&
        result &&
        "timerBase" in result &&
        getRotoPickSeconds(result.timerBase) !== getRotoPickSeconds(prevTimer)
      ) {
        await continueDraft(io, gameId, true);
        io.emit("updateTimer");
      }

      // Handle Error
    } catch (err: any) {
      socket.emit(
        "errorMsg",
        `Error updating game: ${err.message || "Unknown"}`,
      );
    }
  });

  socket.on("nextRound", async (gameId, round) => {
    try {
      // Validation
      gameId = validation.id.parse(gameId);

      // Rotisserie: the host only starts and ends the draft (its rounds are
      // picks, so they go past the pack limit the round check uses)
      if (socket.data.isRoto)
        return await handleRotoRound(io, gameId, currentSessionId);

      round = validation.round.parse(round);

      // Update DB
      const newRound = await nextRound(gameId, round, currentSessionId);
      newRound != null && io.emit("updateRound", newRound);

      // Handle Error
    } catch (err: any) {
      socket.emit(
        "errorMsg",
        `Error changing rounds: ${err.message || "Unknown"}`,
      );
    }
  });

  socket.on("pauseTimer", async (gameId, pause) => {
    try {
      // Validation
      gameId = validation.id.parse(gameId);
      pause = validation.bool.parse(pause);

      await assertHost(io, gameId, currentSessionId);

      // Rotisserie keeps absolute pick deadlines, so a redundant pause/resume
      // would corrupt them. Just tell clients the current state.
      const { isRoto } = socket.data;
      if (isRoto) {
        const paused = (await getTimerSettings(gameId))?.pause ?? null;
        if ((paused != null) === pause) {
          io.emit("updateTimer", paused);
          return;
        }
      }

      // Update DB
      const pauseTimer = await (pause
        ? pauseGame(gameId, currentSessionId)
        : resumeGame(gameId, currentSessionId));
      io.emit("updateTimer", pauseTimer);
      if (isRoto) await continueDraft(io, gameId);

      // Handle Error
    } catch (err: any) {
      socket.emit(
        "errorMsg",
        `Error pausing game: ${err.message || "Unknown"}`,
      );
    }
  });

  socket.on("pickCard", async (playerId, gameCardOrPack, callback) => {
    try {
      // Validation
      playerId = validation.id.parse(playerId);
      gameCardOrPack = validation.idOrNum.parse(gameCardOrPack);
      if (socket.data.isRoto) throw new Error("Rotisserie picks use rotoPick");

      // Update DB
      const player = await pickCard(playerId, gameCardOrPack, currentSessionId);
      if (typeof player === "string")
        throw new Error(
          player === "Player"
            ? "Player not found"
            : "Card was already picked or does not exist",
        );

      // Update Client(s)
      metrics.picksMade.inc({ actor: "human" });
      io.emit("updatePick", player.id, player.pick, player.passingToId);
      callback(player.pick);

      await handleBotPicks(io, socket, player.gameId);

      // Handle Error
    } catch (err: any) {
      socket.emit(
        "errorMsg",
        `Error picking card: ${err.message || "Unknown"}`,
      );
      callback(undefined);
    }
  });

  socket.on("setWatchPw", async (gameId, password) => {
    try {
      // Validation
      gameId = validation.id.parse(gameId);
      password = authPassword.parse(password) ?? null;

      // Update DB
      const exists = await setPassword(gameId, password, currentSessionId);
      if (exists === null) throw new Error("Failed to save password");

      io.emit("updateWatchPw", exists ? "Enabled" : null);

      // Handle Error
    } catch (err: any) {
      socket.emit(
        "errorMsg",
        `Error updating watch password: ${err.message || "Unknown"}`,
      );
    }
  });

  socket.on("watcherLogin", async (gameId, sessionId, password, callback) => {
    try {
      // Validation
      gameId = validation.id.parse(gameId);
      sessionId = validation.session.parse(sessionId);
      password = authPassword.parse(password);

      // Login checks
      const isBanned = await checkBan(gameId, sessionId);
      if (isBanned) throw new Error(banMsg);

      const isLoggedIn = await userIsWatcher(gameId, sessionId);
      if (isLoggedIn) return callback(true, undefined); // Already logged in
      if (!password) throw new Error(noPwMsg);

      const message = await testPassword(gameId, password);
      if (message) throw new Error(message);

      const game = await userInGame(gameId, sessionId);
      if (game && !gameIsEnded(game))
        throw new Error("Players cannot view log until game has ended");

      // Update DB
      const result = await setWatcher(gameId, sessionId, true);
      if (result.sessionId !== sessionId) throw new Error("Server failure");

      callback(true, undefined);
      io.emit("updateWatcher", sessionId, true, result.name || undefined);

      // Handle Error
    } catch (err: any) {
      if (typeof err.message === "string" && err.message[0] === "[") {
        // Zod error
        const errorArray = JSON.parse(err.message);
        callback(
          false,
          (errorArray[0]?.message || "Password input error").replace(
            "String",
            "Password",
          ),
        );
      } else if (isDbErr(err)) {
        // Prisma error
        console.error("DATABASE ERROR", err);
        callback(false, "Database error");
      } else {
        // Generic error
        callback(false, err.message || "Login failed");
      }
    }
  });

  socket.on("dropWatcher", async (gameId, sessionId, byHost) => {
    try {
      // Validation
      gameId = validation.id.parse(gameId);
      sessionId = validation.session.parse(sessionId);

      // Update DB
      const result = await setWatcher(
        gameId,
        sessionId,
        false,
        byHost ? currentSessionId : null,
      );
      if (result.sessionId !== sessionId)
        throw new Error("Failed to drop watcher");

      io.emit("updateWatcher", sessionId, false, undefined);

      // Handle Error
    } catch (err: any) {
      socket.emit(
        "errorMsg",
        `Error dropping watcher: ${err.message || "Unknown"}`,
      );
    }
  });

  socket.on("undoPick", async (gameId, pick, playerId) => {
    try {
      // Validation
      gameId = validation.id.parse(gameId);
      pick = pickNumber.parse(pick);
      await assertHost(io, gameId, currentSessionId);
      if (socket.data.isRoto)
        return await handleRotoUndo(io, gameId, pick, currentSessionId);

      const id = validation.id.parse(playerId);

      // Update DB (Queued with bot picks)
      await serialized(`bots:${gameId}`, () =>
        undoPick(gameId, id, pick, currentSessionId),
      );

      // Update Client(s)
      io.emit("updateUndo", id, pick);

      // Handle Error
    } catch (err: any) {
      socket.emit(
        "errorMsg",
        `Error undoing pick: ${err.message || "Unknown"}`,
      );
    }
  });

  socket.on(
    "viewCards",
    async (gameId, sessionId, playerId, cards, callback) => {
      const authErrorCode = await canView(
        gameId,
        sessionId,
        playerId,
        cards,
        false,
      );
      if (authErrorCode)
        return callback(
          false,
          viewAuthError[authErrorCode] || viewAuthError.DEFAULT,
        );
      callback(true);
      if (!socket.data.isRoto) io.emit("viewedCards", sessionId);
    },
  );
}

export async function handleBotPicks(
  io: GameNamespace,
  socket: GameSocket,
  gameId: Game["id"],
) {
  // Check for and execute bot picks
  try {
    if (socket.data.isRoto) return await continueDraft(io, gameId);

    await serialized(`bots:${gameId}`, async () => {
      const picks = await getBotPicks(gameId);
      for (const pick of picks) {
        const bot = await pickCard(...pick);
        if (typeof bot === "string")
          throw new Error(
            bot === "Player"
              ? "Bot not found"
              : "Card was already picked or does not exist",
          );

        metrics.picksMade.inc({ actor: "bot" });
        io.emit("updatePick", bot.id, bot.pick, bot.passingToId);
      }
    });
  } catch (err: any) {
    socket.emit(
      "errorMsg",
      `Error picking bot cards: ${err.message || "Unknown"}`,
    );
  }
}

import type { Game, Player } from "@prisma/client";
import type {
  GameNamespace,
  GameSocket,
} from "backend/controllers/game.socket.d";
import prisma, { isDbErr } from "backend/libs/db";
import serialized from "backend/libs/serialized";
import {
  autoPickFor,
  clearAutopick,
  getRotoSnapshot,
  replaceAutoPick,
  rotoPick,
  setAutopick,
  setOrder,
  shuffleOrder,
  startRoto,
  endRoto,
} from "./roto.services";
import {
  clearQueue,
  getQueueSlots,
  setQueueSlots,
} from "./queue.services";
import { broadcastClaim, continueDraft, ensureRunning } from "./roto.runtime";
import { RotoError } from "backend/utils/roto/roto.utils";
import validation from "types/game.validation";
import { pickNumber, playerOrder, queueSlots } from "types/roto.validation";

// -- HELPERS -- \\

const getNsUrl = (io: GameNamespace) => io.name.slice("/game/".length);

const errorText = (err: any) => {
  if (err instanceof RotoError) return err.message;
  if (isDbErr(err)) {
    console.error("DATABASE ERROR", err);
    return "Database error";
  }
  return err?.message || "Unknown";
};

/** The seat (must belong to this namespace's game). */
async function getSeat(io: GameNamespace, playerId: Player["id"]) {
  const seat = await prisma.player.findUnique({
    where: { id: playerId },
    select: { gameId: true, sessionId: true, game: { select: { url: true } } },
  });
  if (!seat || seat.game.url !== getNsUrl(io))
    throw new RotoError("Player not found");
  return seat;
}

/** The seat must belong to this game and be occupied by the caller. */
async function assertOwnSeat(
  io: GameNamespace,
  playerId: Player["id"],
  sessionId: Player["sessionId"],
) {
  const seat = await getSeat(io, playerId);
  if (!sessionId || seat.sessionId !== sessionId)
    throw new RotoError("This is not your seat");
  return seat;
}

export async function assertHost(
  io: GameNamespace,
  gameId: Game["id"],
  sessionId: Player["sessionId"],
) {
  const game = await prisma.game.findUnique({
    where: { id: gameId },
    select: { url: true, hostId: true, round: true },
  });
  if (!game || game.url !== getNsUrl(io)) throw new RotoError("Game not found");
  if (!sessionId || game.hostId !== sessionId)
    throw new RotoError("Only the host can do that");
  return game;
}

/** If this player is on the clock, re-arm their timer (e.g. after their
 *  autopick mode changed) and tell clients to fetch the deadline. Their clock
 *  carries on: this must never hand out a fresh one. */
async function rearmIfCurrent(
  io: GameNamespace,
  gameId: Game["id"],
  playerId: Player["id"],
) {
  const game = await getRotoSnapshot({ id: gameId });
  if (game?.current?.id !== playerId) return;
  await continueDraft(io, gameId);
  io.emit("updateTimer");
}

/** A seat changed hands: its new occupant starts with no queue and autopick off. */
export async function resetSeat(
  io: GameNamespace,
  gameId: Game["id"],
  playerId: Player["id"],
) {
  await clearQueue(playerId);
  if (await clearAutopick(playerId)) io.emit("updateAutopick", playerId, false);
  // (A bot's short delay no longer applies to a person taking its seat)
  await rearmIfCurrent(io, gameId, playerId);
}

// -- HANDLERS CALLED FROM THE SHARED GAME LISTENERS -- \\

/** The host's round button: start the draft, or end it once every pick is made. */
export async function handleRotoRound(
  io: GameNamespace,
  gameId: Game["id"],
  sessionId: Player["sessionId"],
) {
  const { round } = await assertHost(io, gameId, sessionId);
  if (round > 0) {
    io.emit("updateRound", await endRoto(gameId, sessionId));
    return;
  }
  io.emit("updateRound", await startRoto(gameId, sessionId));
  await continueDraft(io, gameId);
}

// -- ROTISSERIE-ONLY LISTENERS -- \\

export default function addRotoListeners(
  io: GameNamespace,
  socket: GameSocket,
  currentSessionId: Player["sessionId"],
) {
  if (!socket.data.isRoto) return;

  // A draft in progress needs its clock/bots running (e.g. after a restart)
  ensureRunning(io, { url: getNsUrl(io) }).catch((err) =>
    console.error("Rotisserie resume failed", err),
  );

  socket.on("setQueue", (playerId, slots, callback) =>
    // Queue the whole handler (validation included) synchronously, so edits
    // are applied in the order they were received
    serialized(`queue:${String(playerId)}`, async () => {
      const reply = typeof callback === "function" ? callback : () => {};
      let ownedId: Player["id"] | undefined; // Set once the caller is verified
      try {
        const id = validation.id.parse(playerId);
        const parsed = queueSlots.parse(slots);
        const { gameId } = await assertOwnSeat(io, id, currentSessionId);
        ownedId = id;

        reply(await setQueueSlots(id, gameId, parsed));
      } catch (err: any) {
        socket.emit("errorMsg", `Error saving queue: ${errorText(err)}`);
        // Queues are private: only hand the stored queue back to its owner
        reply(
          ownedId
            ? await getQueueSlots(ownedId).catch(() => undefined)
            : undefined,
        );
      }
    }).catch((err) => console.error("Rotisserie queue save failed", err)),
  );

  // n: the overall pick number meant, so a late pick can't take the next turn.
  // auto: sent when the picker's clock ran out (their selected card), so it
  // may replace the server's guess for that pick if it arrives a little late
  socket.on("rotoPick", async (playerId, gameCardId, n, auto, callback) => {
    const reply = typeof callback === "function" ? callback : () => {};
    try {
      playerId = validation.id.parse(playerId);
      gameCardId = validation.id.parse(gameCardId);
      n = pickNumber.parse(n);
      auto = validation.bool.parse(auto);
      const { gameId } = await assertOwnSeat(io, playerId, currentSessionId);

      // (Queued with the timer's pick, so a late pick sees a finished guess)
      const result = await serialized(`pick:${gameId}`, () =>
        rotoPick(playerId, gameCardId, { sessionId: currentSessionId, n }),
      ).catch(async (err) => {
        // Too late for this pick: try to replace the server's guess instead
        if (!auto || !(err instanceof RotoError)) throw err;
        const swap = await replaceAutoPick(
          playerId,
          gameCardId,
          n,
          currentSessionId,
        ).catch((swapErr) => {
          console.warn(
            `Late rotisserie pick not applied (player ${playerId}, pick ${n}):`,
            errorText(swapErr),
          );
          throw swapErr;
        });
        if (!swap) throw err;
        if (swap.replaced !== gameCardId) io.emit("replacePick", playerId, n);
        return null;
      });
      // (Either way, a number tells the picker it went through)
      if (!result) return reply(n);

      broadcastClaim(io, result, "human");
      reply(result.pick);
      await continueDraft(io, result.gameId);
    } catch (err: any) {
      socket.emit("errorMsg", `Error picking card: ${errorText(err)}`);
      reply(undefined);
    }
  });

  socket.on("setOrder", async (gameId, playerIds) => {
    try {
      gameId = validation.id.parse(gameId);
      const order = playerOrder.parse(playerIds);
      await assertHost(io, gameId, currentSessionId);

      io.emit("updateOrder", await setOrder(gameId, order, currentSessionId));
    } catch (err: any) {
      socket.emit("errorMsg", `Error setting seat order: ${errorText(err)}`);
    }
  });

  socket.on("shuffleOrder", async (gameId) => {
    try {
      gameId = validation.id.parse(gameId);
      await assertHost(io, gameId, currentSessionId);

      io.emit("updateOrder", await shuffleOrder(gameId, currentSessionId));
    } catch (err: any) {
      socket.emit("errorMsg", `Error shuffling seats: ${errorText(err)}`);
    }
  });

  socket.on("setAutopick", async (playerId, enabled, byHost) => {
    try {
      playerId = validation.id.parse(playerId);
      enabled = validation.bool.parse(enabled);

      // A player switches their own seat; the host can switch anyone's
      const { gameId } = byHost
        ? await getSeat(io, playerId)
        : await assertOwnSeat(io, playerId, currentSessionId);
      if (byHost) await assertHost(io, gameId, currentSessionId);

      const changed = await setAutopick(playerId, enabled, {
        sessionId: currentSessionId,
        hostId: byHost ? currentSessionId : null,
      });
      io.emit("updateAutopick", playerId, enabled);
      if (changed) await rearmIfCurrent(io, gameId, playerId);
    } catch (err: any) {
      socket.emit("errorMsg", `Error setting autopick: ${errorText(err)}`);
    }
  });

  socket.on("forcePick", async (gameId, n) => {
    try {
      gameId = validation.id.parse(gameId);
      n = pickNumber.parse(n);
      await assertHost(io, gameId, currentSessionId);

      // (Queued with the other picks, see rotoPick)
      const result = await serialized(`pick:${gameId}`, async () => {
        const game = await getRotoSnapshot({ id: gameId });
        if (!game?.current) throw new RotoError("Nobody is on the clock");

        return autoPickFor(game.current.id, {
          sessionId: currentSessionId,
          hostId: currentSessionId,
          ignorePause: true,
          n,
        });
      });
      if (typeof result === "object") broadcastClaim(io, result, "auto");
      await continueDraft(io, gameId);
    } catch (err: any) {
      socket.emit("errorMsg", `Error forcing pick: ${errorText(err)}`);
    }
  });
}

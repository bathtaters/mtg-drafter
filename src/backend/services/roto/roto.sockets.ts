import type { Game, GameCard, Player } from "@prisma/client";
import type {
  GameNamespace,
  GameSocket,
} from "backend/controllers/game.socket.d";
import prisma, { isDbErr } from "backend/libs/db";
import {
  autoPickFor,
  clearAutopick,
  getDraftType,
  getRotoSnapshot,
  rotoPick,
  setAutopick,
  setOrder,
  shuffleOrder,
  startRoto,
} from "./roto.services";
import {
  getQueueSlots,
  serialized,
  setQueueSlots,
} from "./roto.queue.services";
import { broadcastClaim, continueDraft, ensureRunning } from "./roto.runtime";
import { RotoError } from "backend/utils/roto/roto.utils";
import validation from "types/game.validation";
import { playerOrder, queueSlots } from "types/roto.validation";

// -- HELPERS -- \\

const getNsUrl = (io: GameNamespace) => io.name.slice("/game/".length);

/** Namespaces are one per game, so this says whether the game is a roto draft. */
export const isRotoNamespace = async (io: GameNamespace) =>
  (await getDraftType(getNsUrl(io))) === "rotisserie";

const errorText = (err: any) => {
  if (err instanceof RotoError) return err.message;
  if (isDbErr(err)) {
    console.error("DATABASE ERROR", err);
    return "Database error";
  }
  return err?.message || "Unknown";
};

/** The seat must belong to this game and be occupied by the caller. */
async function assertOwnSeat(
  io: GameNamespace,
  playerId: Player["id"],
  sessionId: Player["sessionId"],
) {
  const seat = await prisma.player.findUnique({
    where: { id: playerId },
    select: { sessionId: true, game: { select: { url: true } } },
  });
  if (!seat || seat.game.url !== getNsUrl(io))
    throw new RotoError("Player not found");
  if (!sessionId || seat.sessionId !== sessionId)
    throw new RotoError("This is not your seat");
}

export async function assertHost(
  io: GameNamespace,
  gameId: Game["id"],
  sessionId: Player["sessionId"],
) {
  const game = await prisma.game.findUnique({
    where: { id: gameId },
    select: { url: true, hostId: true },
  });
  if (!game || game.url !== getNsUrl(io)) throw new RotoError("Game not found");
  if (!sessionId || game.hostId !== sessionId)
    throw new RotoError("Only the host can do that");
}

/** The seat's game id, checked to belong to this namespace's game. */
async function getSeatGameId(io: GameNamespace, playerId: Player["id"]) {
  const seat = await prisma.player.findUnique({
    where: { id: playerId },
    select: { gameId: true, game: { select: { url: true } } },
  });
  if (!seat || seat.game.url !== getNsUrl(io))
    throw new RotoError("Player not found");
  return seat.gameId;
}

/** If this player is on the clock, restart their clock (e.g. after their
 *  autopick mode changed) and tell clients to fetch the new deadline. */
async function restartClockIfCurrent(
  io: GameNamespace,
  gameId: Game["id"],
  playerId: Player["id"],
) {
  const game = await getRotoSnapshot({ id: gameId });
  if (game?.current?.id !== playerId) return;
  await continueDraft(io, gameId, true);
  io.emit("updateTimer");
}

/** A seat changed hands: its new occupant starts with autopick off. */
export async function resetAutopick(
  io: GameNamespace,
  gameId: Game["id"],
  playerId: Player["id"],
) {
  if (!(await clearAutopick(playerId))) return;
  io.emit("updateAutopick", playerId, false);
  await restartClockIfCurrent(io, gameId, playerId);
}

// -- HANDLERS CALLED FROM THE SHARED GAME LISTENERS -- \\

export async function handleRotoPick(
  io: GameNamespace,
  sessionId: Player["sessionId"],
  playerId: Player["id"],
  gameCardId: GameCard["id"] | number,
  callback: (pick?: number) => void,
) {
  if (typeof gameCardId !== "string")
    throw new RotoError("Select a card to pick");
  await assertOwnSeat(io, playerId, sessionId);

  const result = await rotoPick(playerId, gameCardId, { sessionId });
  broadcastClaim(io, result, "human");
  if (typeof callback === "function") callback(result.pick);

  await continueDraft(io, result.gameId);
}

export async function handleRotoStart(
  io: GameNamespace,
  gameId: Game["id"],
  sessionId: Player["sessionId"],
) {
  await assertHost(io, gameId, sessionId);
  const { round } = await startRoto(gameId, sessionId);
  io.emit("updateRound", round);
  await continueDraft(io, gameId);
}

/** Re-sync bots/timer after a pause, resume or timer-length change. */
export async function syncRotoGame(
  io: GameNamespace,
  gameId: Game["id"],
  resetTimer = false,
) {
  await continueDraft(io, gameId, resetTimer);
}

// -- ROTISSERIE-ONLY LISTENERS -- \\

export default function addRotoListeners(
  io: GameNamespace,
  socket: GameSocket,
  currentSessionId: Player["sessionId"],
) {
  // A draft in progress needs its clock/bots running (e.g. after a restart)
  isRotoNamespace(io)
    .then(async (isRoto) => {
      if (!isRoto) return;
      const game = await getRotoSnapshot({ url: getNsUrl(io) });
      if (game) await ensureRunning(io, game.id);
    })
    .catch((err) => console.error("Rotisserie resume failed", err));

  socket.on("setQueue", (playerId, slots, callback) =>
    // Queue the whole handler (validation included) synchronously, so edits
    // are applied in the order they were received
    serialized(String(playerId), async () => {
      const reply = typeof callback === "function" ? callback : () => {};
      let ownedId: Player["id"] | undefined; // Set once the caller is verified
      try {
        const id = validation.id.parse(playerId);
        const parsed = queueSlots.parse(slots);
        if (!(await isRotoNamespace(io)))
          throw new RotoError("This is not a rotisserie draft");
        await assertOwnSeat(io, id, currentSessionId);
        ownedId = id;

        reply(await setQueueSlots(id, parsed));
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
      if (!(await isRotoNamespace(io)))
        throw new RotoError("This is not a rotisserie draft");

      // A player switches their own seat; the host can switch anyone's
      const gameId = await getSeatGameId(io, playerId);
      if (byHost) await assertHost(io, gameId, currentSessionId);
      else await assertOwnSeat(io, playerId, currentSessionId);

      const result = await setAutopick(playerId, enabled, {
        sessionId: currentSessionId,
        hostId: byHost ? currentSessionId : null,
      });
      io.emit("updateAutopick", playerId, enabled);
      // A repeated request must not hand out a fresh clock
      if (result.changed) await restartClockIfCurrent(io, gameId, playerId);
    } catch (err: any) {
      socket.emit("errorMsg", `Error setting autopick: ${errorText(err)}`);
    }
  });

  socket.on("forcePick", async (gameId) => {
    try {
      gameId = validation.id.parse(gameId);
      await assertHost(io, gameId, currentSessionId);

      const game = await getRotoSnapshot({ id: gameId });
      if (!game?.current) throw new RotoError("Nobody is on the clock");

      const result = await autoPickFor(game.current.id, {
        sessionId: currentSessionId,
        hostId: currentSessionId,
        ignorePause: true,
      });
      broadcastClaim(io, result, "auto");
      await continueDraft(io, gameId);
    } catch (err: any) {
      socket.emit("errorMsg", `Error forcing pick: ${errorText(err)}`);
    }
  });
}
